import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common'
import {
  HealthCycleDailyLog,
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCycleMode,
  HealthCyclePainLevel,
  HealthCyclePeriod,
  HealthCyclePeriodSource,
  HealthCycleSettings,
  Prisma
} from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service'
import {
  CreateHealthCyclePeriodDto,
  DailyBriefingResponseDto,
  DailyLogOptionsResponseDto,
  DeletePeriodResponseDto,
  ForecastQueryDto,
  HealthCycleCalendarQueryDto,
  HealthCycleCalendarResponseDto,
  HealthCycleCalendarSummaryDto,
  HealthCycleDailyLogResponseDto,
  HealthCycleDateActionDto,
  HealthCycleForecastResponseDto,
  HealthCyclePhaseDto,
  HealthCyclePhaseKey,
  HealthCyclePeriodResponseDto,
  HealthCyclePeriodEventDto,
  HealthCyclePeriodEventResponseDto,
  HealthCycleSettingsResponseDto,
  HealthCycleTrendsResponseDto,
  QuickHealthCycleDailyLogDto,
  ReminderItemDto,
  ReminderQueryDto,
  UpcomingRemindersResponseDto,
  UpdateHealthCyclePeriodDto,
  UpdateHealthCycleSettingsDto,
  UpsertHealthCycleDailyLogDto,
  WeightSummaryResponseDto
} from './dto/health-cycle.dto'

const BUSINESS_TIMEZONE = 'Asia/Shanghai'
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MILLISECONDS_PER_DAY = 86400000
const ALGORITHM_VERSION = 'internal-v2'
const PERIOD_END_EDIT_WINDOW_DAYS = 5
// 两次经期之间至少保留 5 天安全间隔，避免错误叠加或重叠。
const MIN_INTER_PERIOD_GAP_DAYS = 5
// 美柚规则：距下次经期开始日在「默认经期天数 + 4 天」内视为将开始日提前，更早则视为独立补录历史经期。
const EARLY_START_BUFFER_DAYS = 4
// 美柚排卵期窗口：排卵日前 5 天 + 排卵日 + 后 4 天（共 10 天）。
const FERTILE_WINDOW_DAYS_BEFORE_OVULATION = 5
const FERTILE_WINDOW_DAYS_AFTER_OVULATION = 4
const PREMENSTRUAL_WINDOW_DAYS = 6
const FLOW_LEVEL_OPTIONS = [
  HealthCycleFlowLevel.very_light,
  HealthCycleFlowLevel.light,
  HealthCycleFlowLevel.medium,
  HealthCycleFlowLevel.heavy,
  HealthCycleFlowLevel.very_heavy
]
const FLOW_COLOR_OPTIONS = [
  HealthCycleFlowColor.light_red,
  HealthCycleFlowColor.bright_red,
  HealthCycleFlowColor.dark_red,
  HealthCycleFlowColor.brown,
  HealthCycleFlowColor.black
]
const PAIN_LEVEL_OPTIONS = [
  HealthCyclePainLevel.none,
  HealthCyclePainLevel.mild,
  HealthCyclePainLevel.moderate,
  HealthCyclePainLevel.severe,
  HealthCyclePainLevel.extreme
]
const MOOD_OPTIONS = ['calm', 'good', 'tired', 'irritable', 'anxious', 'sad', 'energetic']
const SYMPTOM_OPTIONS = [
  'cramps',
  'bloating',
  'fatigue',
  'breast_tenderness',
  'headache',
  'back_pain',
  'acne',
  'insomnia',
  'nausea',
  'appetite_change'
]
const DISCHARGE_OPTIONS = ['none', 'dry', 'sticky', 'creamy', 'watery', 'egg_white']
const CALENDAR_LEGEND = [
  { key: 'period', label: '月经期', colorToken: 'period' },
  { key: 'predicted_period', label: '预测经期', colorToken: 'predictedPeriod' },
  { key: 'fertile_window', label: '排卵期', colorToken: 'fertileWindow' },
  { key: 'ovulation', label: '排卵日', colorToken: 'ovulation' },
  { key: 'ordinary_reference', label: '普通日', colorToken: 'ordinaryReference' }
]

type BusinessDate = {
  value: string
  year: number
  month: number
  day: number
  epochDay: number
}

type ReminderSettings = {
  periodStartEnabled: boolean
  periodStartOffsetDays: number
  ovulationEnabled: boolean
  ovulationOffsetDays: number
  fertileWindowEnabled: boolean
  delayedEnabled: boolean
  dailySummaryEnabled: boolean
  quietHours: {
    start: string
    end: string
  }
}

type ForecastStats = {
  cycleLengths: number[]
  periodLengths: number[]
  averageCycleDays: number
  averagePeriodDays: number
  stabilityScore: number
  confidence: number
  confidenceLevel: 'low' | 'medium' | 'high'
  isIrregular: boolean
  guidance: string
  recordsCount: number
}

type ForecastSnapshot = {
  source: string
  currentPeriodStart: string
  currentPeriodEnd: string
  nextPeriodStart: string
  nextPeriodEnd: string
  ovulationDate: string
  fertileWindowStart: string
  fertileWindowEnd: string
  follicularPhaseStart: string
  follicularPhaseEnd: string
  lutealPhaseStart: string
  lutealPhaseEnd: string
  cycleDays: number
  periodDays: number
  confidence: number
  confidenceLevel: 'low' | 'medium' | 'high'
  isIrregular: boolean
  message: string
  algorithmVersion: string
}

type DailyLogWritable = {
  flowLevel?: HealthCycleFlowLevel | null
  flowColor?: HealthCycleFlowColor | null
  painLevel?: HealthCyclePainLevel | null
  mood?: string | null
  symptoms?: string[]
  dischargeType?: string | null
  sexualActivity?: boolean | null
  bbt?: Prisma.Decimal | null
  weight?: Prisma.Decimal | null
  note?: string | null
}

type CalendarPhase = 'period' | 'predicted_period' | 'fertile_window' | 'ovulation' | 'ordinary_reference'

type PeriodWritable = {
  startDate: Date
  endDate: Date | null
  cycleDays: number
  periodDays: number
  note: string | null
  source: HealthCyclePeriodSource
}

const DEFAULT_REMINDERS: ReminderSettings = {
  periodStartEnabled: true,
  periodStartOffsetDays: 1,
  ovulationEnabled: true,
  ovulationOffsetDays: 0,
  fertileWindowEnabled: true,
  delayedEnabled: true,
  dailySummaryEnabled: true,
  quietHours: {
    start: '22:00',
    end: '08:00'
  }
}

const REMINDER_PRIORITY: Record<string, number> = {
  period_ongoing: 8,
  delayed: 7,
  period_start: 6,
  ovulation: 5,
  fertile: 4,
  luteal: 3,
  follicular: 2,
  daily_log: 1,
  daily_summary: 1,
  safe: 0
}

@Injectable()
export class HealthCycleService {
  private readonly logger = new Logger(HealthCycleService.name)

  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    @Optional() private readonly reminders?: ReminderSchedulerService
  ) {}

  async getSettings (userId: string): Promise<HealthCycleSettingsResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    return this.toSettingsResponse(settings)
  }

  async updateSettings (
    userId: string,
    dto: UpdateHealthCycleSettingsDto
  ): Promise<HealthCycleSettingsResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const existing = await this.getOrCreateSettings(membership.householdId, userId)
    const data: Prisma.HealthCycleSettingsUpdateInput = {
      lastUpdatedByUser: {
        connect: { id: userId }
      }
    }

    if (dto.mode !== undefined) {
      data.mode = dto.mode
    }
    if (dto.timezone !== undefined) {
      data.timezone = this.normalizeTimezone(dto.timezone)
    }
    if (dto.averageCycleDays !== undefined) {
      data.averageCycleDays = dto.averageCycleDays
    }
    if (dto.averagePeriodDays !== undefined) {
      data.averagePeriodDays = dto.averagePeriodDays
    }
    if (dto.smartPredictionEnabled !== undefined) {
      data.smartPredictionEnabled = dto.smartPredictionEnabled
    }
    if (dto.autoFillEnabled !== undefined) {
      data.autoFillEnabled = dto.autoFillEnabled
    }
    if (dto.reminders !== undefined) {
      data.reminders = this.mergeReminderSettings(existing.reminders, dto.reminders) as unknown as Prisma.InputJsonValue
    }

    const updated = await this.prisma.healthCycleSettings.update({
      where: { householdId: membership.householdId },
      data
    })
    if (
      dto.averageCycleDays !== undefined ||
      dto.averagePeriodDays !== undefined ||
      dto.smartPredictionEnabled !== undefined ||
      dto.timezone !== undefined
    ) {
      await this.clearQueuedPeriodReminders(membership.householdId)
    }
    return this.toSettingsResponse(updated)
  }

  async getDailyLog (
    userId: string,
    logDate: string
  ): Promise<HealthCycleDailyLogResponseDto | null> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const date = this.parseDateOnly(logDate, 'logDate')
    const log = await this.prisma.healthCycleDailyLog.findUnique({
      where: {
        householdId_logDate: {
          householdId: membership.householdId,
          logDate: this.toUtcDate(date)
        }
      }
    })
    return log ? this.toDailyLogResponse(log) : null
  }

  async getCalendar (
    userId: string,
    query: HealthCycleCalendarQueryDto
  ): Promise<HealthCycleCalendarResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const start = this.parseDateOnly(query.startDate, 'startDate')
    const end = this.parseDateOnly(query.endDate, 'endDate')
    const today = this.getBusinessDate(undefined, settings.timezone)
    const selected = this.parseDateOnly(query.selectedDate ?? today.value, 'selectedDate')

    if (end.epochDay < start.epochDay) {
      throw new BadRequestException('endDate must not be earlier than startDate.')
    }
    if (end.epochDay - start.epochDay > 120) {
      throw new BadRequestException('calendar date range must not exceed 120 days.')
    }

    const logs = await this.prisma.healthCycleDailyLog.findMany({
      where: {
        householdId: membership.householdId,
        logDate: {
          gte: this.toUtcDate(start),
          lte: this.toUtcDate(end)
        }
      },
      orderBy: [
        { logDate: 'asc' },
        { createdAt: 'asc' }
      ]
    })
    // GET 只读不写：预测永远保持预测态，不再静默写入真实经期，避免污染周期统计。
    const periods = await this.findPeriods(membership.householdId)
    const ascendingPeriods = this.sortPeriodsAscending(periods)
    const observedAscending = this.filterObservedPeriods(ascendingPeriods)
    const logsByDate = new Map(logs.map(log => [this.formatDateOnly(log.logDate), log]))
    const forecast = this.buildHouseholdForecast(settings, periods)
    const days: HealthCycleCalendarResponseDto['days'] = []

    for (let offset = 0; offset <= end.epochDay - start.epochDay; offset += 1) {
      const day = this.addDays(start, offset)
      const period = this.findPeriodCoveringDate(observedAscending, day, settings)
      const resolved = this.resolveDayCycleInfo(day, today, period, observedAscending, forecast, settings)
      const log = logsByDate.get(day.value) ?? null
      days.push({
        date: day.value,
        inCurrentMonth: day.year === selected.year && day.month === selected.month,
        phase: resolved.phase,
        cyclePhase: resolved.cyclePhase,
        isToday: day.value === today.value,
        isSelectedDefault: day.value === selected.value,
        hasDailyLog: log !== null,
        periodId: period?.id ?? null,
        dailyLog: log ? this.toDailyLogResponse(log) : null,
        primaryAction: this.buildDateAction(day, observedAscending, settings, today)
      })
    }

    const openPeriod = [...observedAscending].reverse().find(period => period.endDate === null) ?? null
    return {
      startDate: start.value,
      endDate: end.value,
      today: today.value,
      selectedDateDefault: selected.value,
      currentOpenPeriodId: openPeriod?.id ?? null,
      summary: this.buildCalendarSummary(today, observedAscending, forecast, settings),
      days,
      legend: CALENDAR_LEGEND
    }
  }

  async startPeriodEvent (
    userId: string,
    dto: HealthCyclePeriodEventDto
  ): Promise<HealthCyclePeriodEventResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const today = this.getBusinessDate(undefined, settings.timezone)
    const date = this.parseDateOnly(dto.date, 'date')
    const allPeriods = await this.findPeriods(membership.householdId)
    const periods = this.filterObservedPeriods(this.sortPeriodsAscending(allPeriods))
    const action = this.buildDateAction(date, periods, settings, today)
    if (
      action.type !== 'create_period_start' &&
      action.type !== 'insert_period_start' &&
      action.type !== 'update_next_period_start'
    ) {
      throw new BadRequestException(action.disabledReason ?? '该日期暂不支持标记经期开始。')
    }
    if (dto.targetPeriodId && action.targetPeriodId && dto.targetPeriodId !== action.targetPeriodId) {
      throw new BadRequestException('targetPeriodId does not match the calendar action.')
    }

    let targetId = action.targetPeriodId ?? dto.targetPeriodId ?? null
    const affectedIds = new Set<string>()
    const stats = this.calculateStats(periods, settings)
    const defaultPeriodDays = Math.max(
      settings.smartPredictionEnabled && periods.length > 0 ? stats.averagePeriodDays : settings.averagePeriodDays,
      1
    )

    if (action.type === 'update_next_period_start') {
      if (!targetId) {
        throw new BadRequestException('targetPeriodId is required for this calendar action.')
      }
      const target = await this.getScopedPeriodOrThrow(membership.householdId, targetId)
      const existingEnd = target.endDate
        ? this.parseDateOnly(this.formatDateOnly(target.endDate), 'endDate')
        : this.addDays(date, defaultPeriodDays - 1)
      const nextEnd = existingEnd.epochDay >= date.epochDay
        ? existingEnd
        : this.addDays(date, defaultPeriodDays - 1)
      await this.prisma.healthCyclePeriod.update({
        where: { id: target.id },
        data: {
          startDate: this.toUtcDate(date),
          endDate: this.toUtcDate(nextEnd),
          periodDays: this.calculateInclusiveDays(date, nextEnd),
          lastUpdatedByUserId: userId
        }
      })
      affectedIds.add(target.id)
    } else {
      // 新建经期时按平均经期自动生成闭合结束日，避免产生永远未关闭的半开放记录锁死后续日期。
      const nextPeriod = periods.find(period => {
        const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
        return start.epochDay > date.epochDay
      })
      let computedEnd = this.addDays(date, defaultPeriodDays - 1)
      if (nextPeriod) {
        const nextStart = this.parseDateOnly(this.formatDateOnly(nextPeriod.startDate), 'startDate')
        const latestAllowedEnd = this.addDays(nextStart, -1)
        if (computedEnd.epochDay > latestAllowedEnd.epochDay) {
          computedEnd = latestAllowedEnd.epochDay >= date.epochDay ? latestAllowedEnd : date
        }
      }
      const period = await this.prisma.healthCyclePeriod.create({
        data: {
          householdId: membership.householdId,
          startDate: this.toUtcDate(date),
          endDate: this.toUtcDate(computedEnd),
          cycleDays: Math.max(settings.averageCycleDays, 1),
          periodDays: this.calculateInclusiveDays(date, computedEnd),
          source: HealthCyclePeriodSource.manual,
          lastUpdatedByUserId: userId
        }
      })
      targetId = period.id
      affectedIds.add(period.id)
    }

    const refreshed = await this.recomputePeriodCaches(membership.householdId, settings, userId)
    await this.clearQueuedPeriodReminders(membership.householdId)
    const targetPeriod = refreshed.find(period => period.id === targetId)
    if (!targetPeriod) {
      throw new NotFoundException('Updated period was not found after saving.')
    }
    return {
      action,
      period: this.toPeriodResponse(targetPeriod),
      affectedPeriods: refreshed.filter(period => affectedIds.has(period.id)).map(period => this.toPeriodResponse(period))
    }
  }

  async endPeriodEvent (
    userId: string,
    dto: HealthCyclePeriodEventDto
  ): Promise<HealthCyclePeriodEventResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const today = this.getBusinessDate(undefined, settings.timezone)
    const date = this.parseDateOnly(dto.date, 'date')
    const allPeriods = await this.findPeriods(membership.householdId)
    const periods = this.filterObservedPeriods(this.sortPeriodsAscending(allPeriods))
    const action = this.buildDateAction(date, periods, settings, today)
    if (
      action.type !== 'update_period_end' &&
      action.type !== 'update_previous_period_end' &&
      action.type !== 'close_open_period'
    ) {
      throw new BadRequestException(action.disabledReason ?? '该日期暂不支持设为经期结束日。')
    }
    if (!action.targetPeriodId) {
      throw new BadRequestException('targetPeriodId is required for this calendar action.')
    }
    if (dto.targetPeriodId && dto.targetPeriodId !== action.targetPeriodId) {
      throw new BadRequestException('targetPeriodId does not match the calendar action.')
    }

    const target = await this.getScopedPeriodOrThrow(membership.householdId, action.targetPeriodId)
    const start = this.parseDateOnly(this.formatDateOnly(target.startDate), 'startDate')
    if (date.epochDay < start.epochDay) {
      throw new BadRequestException('end date must not be earlier than period start date.')
    }

    await this.prisma.healthCyclePeriod.update({
      where: { id: target.id },
      data: {
        endDate: this.toUtcDate(date),
        periodDays: this.calculateInclusiveDays(start, date),
        lastUpdatedByUserId: userId
      }
    })
    const refreshed = await this.recomputePeriodCaches(membership.householdId, settings, userId)
    await this.clearQueuedPeriodReminders(membership.householdId)
    const targetPeriod = refreshed.find(period => period.id === target.id)
    if (!targetPeriod) {
      throw new NotFoundException('Updated period was not found after saving.')
    }
    return {
      action,
      period: this.toPeriodResponse(targetPeriod),
      affectedPeriods: [this.toPeriodResponse(targetPeriod)]
    }
  }

  async deletePeriodEvent (
    userId: string,
    periodId: string
  ): Promise<DeletePeriodResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    await this.getScopedPeriodOrThrow(membership.householdId, periodId)
    await this.prisma.healthCyclePeriod.delete({
      where: { id: periodId }
    })
    await this.recomputePeriodCaches(membership.householdId, settings, userId)
    await this.clearQueuedPeriodReminders(membership.householdId)
    return {
      id: periodId,
      deleted: true
    }
  }

  async quickUpsertDailyLog (
    userId: string,
    dto: QuickHealthCycleDailyLogDto
  ): Promise<HealthCycleDailyLogResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const businessDate = this.getBusinessDate()
    const logDate = this.parseDateOnly(dto.logDate ?? businessDate.value, 'logDate')
    const updateData = this.buildQuickDailyLogUpdateData(dto)

    if (!this.hasQuickContent(updateData)) {
      throw new BadRequestException('Provide at least one quick daily-log field.')
    }

    const log = await this.prisma.healthCycleDailyLog.upsert({
      where: {
        householdId_logDate: {
          householdId: membership.householdId,
          logDate: this.toUtcDate(logDate)
        }
      },
      create: {
        householdId: membership.householdId,
        logDate: this.toUtcDate(logDate),
        ...updateData,
        lastUpdatedByUserId: userId
      },
      update: {
        ...updateData,
        lastUpdatedByUserId: userId
      }
    })
    return this.toDailyLogResponse(log)
  }

  async upsertDailyLog (
    userId: string,
    logDateInput: string,
    dto: UpsertHealthCycleDailyLogDto
  ): Promise<HealthCycleDailyLogResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const logDate = this.parseDateOnly(logDateInput, 'logDate')
    const data = this.buildFullDailyLogData(dto)
    const log = await this.prisma.healthCycleDailyLog.upsert({
      where: {
        householdId_logDate: {
          householdId: membership.householdId,
          logDate: this.toUtcDate(logDate)
        }
      },
      create: {
        householdId: membership.householdId,
        logDate: this.toUtcDate(logDate),
        ...data,
        lastUpdatedByUserId: userId
      },
      update: {
        ...data,
        lastUpdatedByUserId: userId
      }
    })
    return this.toDailyLogResponse(log)
  }

  getDailyLogOptions (): DailyLogOptionsResponseDto {
    return {
      flowLevels: FLOW_LEVEL_OPTIONS,
      flowColors: FLOW_COLOR_OPTIONS,
      painLevels: PAIN_LEVEL_OPTIONS,
      moods: MOOD_OPTIONS,
      symptoms: SYMPTOM_OPTIONS,
      dischargeTypes: DISCHARGE_OPTIONS,
      weightUnit: 'kg'
    }
  }

  async getWeightSummary (
    userId: string,
    logDateInput?: string
  ): Promise<WeightSummaryResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const target = this.parseDateOnly(logDateInput ?? this.getBusinessDate().value, 'logDate')
    return this.getWeightSummaryForHousehold(membership.householdId, target)
  }

  async listPeriods (userId: string): Promise<HealthCyclePeriodResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const periods = await this.findPeriods(membership.householdId)
    return periods.map(period => this.toPeriodResponse(period))
  }

  async createPeriod (
    userId: string,
    dto: CreateHealthCyclePeriodDto
  ): Promise<HealthCyclePeriodResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const normalized = this.normalizeCreatePeriod(dto, settings)
    const period = await this.prisma.healthCyclePeriod.create({
      data: {
        householdId: membership.householdId,
        ...normalized,
        lastUpdatedByUserId: userId
      }
    })
    await this.clearQueuedPeriodReminders(membership.householdId)
    return this.toPeriodResponse(period)
  }

  async updatePeriod (
    userId: string,
    periodId: string,
    dto: UpdateHealthCyclePeriodDto
  ): Promise<HealthCyclePeriodResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const existing = await this.getScopedPeriodOrThrow(membership.householdId, periodId)
    const merged: CreateHealthCyclePeriodDto = {
      startDate: dto.startDate ?? this.formatDateOnly(existing.startDate),
      endDate: dto.endDate ?? (existing.endDate ? this.formatDateOnly(existing.endDate) : undefined),
      cycleDays: dto.cycleDays ?? existing.cycleDays,
      periodDays: dto.periodDays ?? existing.periodDays,
      note: dto.note ?? existing.note ?? undefined,
      source: dto.source ?? existing.source
    }
    const normalized = this.normalizeCreatePeriod(merged)
    const period = await this.prisma.healthCyclePeriod.update({
      where: { id: periodId },
      data: {
        ...normalized,
        lastUpdatedByUserId: userId
      }
    })
    await this.clearQueuedPeriodReminders(membership.householdId)
    return this.toPeriodResponse(period)
  }

  async deletePeriod (userId: string, periodId: string): Promise<DeletePeriodResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    await this.getScopedPeriodOrThrow(membership.householdId, periodId)
    await this.prisma.healthCyclePeriod.delete({
      where: { id: periodId }
    })
    await this.clearQueuedPeriodReminders(membership.householdId)
    return {
      id: periodId,
      deleted: true
    }
  }

  async getForecastForHousehold (
    householdId: string
  ): Promise<HealthCycleForecastResponseDto | null> {
    const settings = await this.getSettingsForHouseholdOrDefault(householdId)
    const periods = await this.findPeriods(householdId)
    const forecast = this.buildHouseholdForecast(settings, periods)
    return forecast ? this.toForecastResponse(forecast) : null
  }

  async getForecast (
    userId: string,
    query: ForecastQueryDto
  ): Promise<HealthCycleForecastResponseDto> {
    const hasManualInput = [query.startDate, query.cycleDays, query.periodDays].some(value => value !== undefined)
    if (hasManualInput) {
      if (!query.startDate || query.cycleDays === undefined || query.periodDays === undefined) {
        throw new BadRequestException('startDate, cycleDays and periodDays are required together for manual preview.')
      }
      return this.toForecastResponse(this.buildForecastFromInputs(
        query.startDate,
        query.cycleDays,
        query.periodDays,
        0.5,
        'manual_preview'
      ))
    }

    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const periods = await this.findPeriods(membership.householdId)
    const forecast = this.buildHouseholdForecast(settings, periods)
    return this.toForecastResponse(forecast ?? this.buildForecastFromInputs(
      this.getBusinessDate(undefined, settings.timezone).value,
      settings.averageCycleDays,
      settings.averagePeriodDays,
      0.2,
      'settings_default',
      {
        confidenceLevel: 'low',
        isIrregular: false,
        guidance: '记录样本还少，建议先记录最近一次经期。'
      }
    ))
  }

  async getUpcomingReminders (
    userId: string,
    query: ReminderQueryDto
  ): Promise<UpcomingRemindersResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const periods = await this.findPeriods(membership.householdId)
    const today = this.getBusinessDate(undefined, settings.timezone)
    const forecast = this.buildHouseholdForecast(settings, periods)
    const items = forecast
      ? this.buildUpcomingReminders(forecast, this.normalizeReminderSettings(settings.reminders), today, query.days ?? 45)
      : []
    const limited = items.slice(0, query.limit ?? 20)
    return {
      count: limited.length,
      items: limited
    }
  }

  async getTrends (userId: string): Promise<HealthCycleTrendsResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    return this.getTrendsForHousehold(membership.householdId, this.getBusinessDate(undefined, settings.timezone), settings)
  }

  async getDailyBriefing (
    userId: string,
    dateInput?: string
  ): Promise<DailyBriefingResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    return this.buildDailyBriefingForHousehold(membership.householdId, settings, dateInput)
  }

  async getDailyBriefingForHousehold (
    householdId: string,
    dateInput?: string
  ): Promise<DailyBriefingResponseDto> {
    const settings = await this.getSettingsForHouseholdOrDefault(householdId)
    return this.buildDailyBriefingForHousehold(householdId, settings, dateInput)
  }

  private async buildDailyBriefingForHousehold (
    householdId: string,
    settings: HealthCycleSettings,
    dateInput?: string
  ): Promise<DailyBriefingResponseDto> {
    const today = this.parseDateOnly(dateInput ?? this.getBusinessDate(undefined, settings.timezone).value, 'date')
    const periods = await this.findPeriods(householdId)
    const forecast = this.buildHouseholdForecast(settings, periods)
    const todayLog = await this.prisma.healthCycleDailyLog.findUnique({
      where: {
        householdId_logDate: {
          householdId,
          logDate: this.toUtcDate(today)
        }
      }
    })
    const remindersToday = forecast ? this.buildTodayReminders(forecast, today) : []
    if (!todayLog) {
      remindersToday.push({
        date: today.value,
        type: 'daily_log',
        title: '记录今日状态',
        message: '今天还没记录状态，补一笔会让预测更准。'
      })
    }
    const upcoming = forecast
      ? this.buildUpcomingReminders(forecast, this.normalizeReminderSettings(settings.reminders), today, 14).slice(0, 5)
      : []
    const trends = await this.getTrendsForHousehold(householdId, today, settings)
    const weightSummary = await this.getWeightSummaryForHousehold(householdId, today)
    const primaryReminder = this.selectPrimaryReminder(remindersToday)
    const observedAscending = this.filterObservedPeriods(this.sortPeriodsAscending(periods))
    const coveringPeriod = this.findPeriodCoveringDate(observedAscending, today, settings)
    const cyclePhase = this.resolveDayCycleInfo(today, today, coveringPeriod, observedAscending, forecast, settings).cyclePhase
    const cycleDay = cyclePhase?.cycleDay ?? null

    return {
      date: today.value,
      headline: this.buildHeadline(primaryReminder, forecast, todayLog, weightSummary),
      summary: {
        mode: settings.mode,
        cycleDay,
        phase: cyclePhase?.key ?? null,
        phaseLabel: cyclePhase?.label ?? null,
        phaseDescription: cyclePhase?.description ?? null,
        cyclePhase,
        todayLog: todayLog ? this.toDailyLogResponse(todayLog) : null,
        nextPeriodStart: forecast?.nextPeriodStart ?? null,
        ovulationDate: forecast?.ovulationDate ?? null,
        confidence: forecast?.confidence ?? 0,
        confidenceLevel: forecast?.confidenceLevel ?? 'low',
        isIrregular: forecast?.isIrregular ?? false
      },
      primaryReminder,
      recording: {
        todayRecorded: todayLog !== null,
        quickLogEndpoint: '/api/v1/health-cycle/daily-logs/quick',
        fullLogEndpoint: `/api/v1/health-cycle/daily-logs/${today.value}`,
        quickLogTemplate: {
          logDate: today.value,
          flowLevel: todayLog?.flowLevel ?? null,
          flowColor: todayLog?.flowColor ?? null,
          painLevel: todayLog?.painLevel ?? null,
          mood: todayLog?.mood ?? null,
          symptoms: todayLog?.symptoms ?? [],
          weight: todayLog?.weight ? Number(todayLog.weight) : null,
          note: todayLog?.note ?? null
        }
      },
      reminders: {
        today: remindersToday,
        upcoming
      },
      trends,
      weightSummary
    }
  }

  private async clearQueuedPeriodReminders (householdId: string) {
    if (!this.reminders) {
      return
    }
    try {
      // 经期记录或周期参数变化后，立即清理队列中基于旧预测生成的待发送提醒。
      await this.reminders.cancelHealthCycleReminders(householdId)
    } catch (error) {
      this.logger.warn(`Failed to cancel health-cycle reminder jobs for household ${householdId}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }
    return membership
  }

  private async getOrCreateSettings (householdId: string, userId: string) {
    const existing = await this.prisma.healthCycleSettings.findUnique({
      where: { householdId }
    })
    if (existing) {
      return existing
    }
    return this.prisma.healthCycleSettings.create({
      data: {
        householdId,
        autoFillEnabled: false,
        reminders: DEFAULT_REMINDERS as unknown as Prisma.InputJsonValue,
        lastUpdatedByUserId: userId
      }
    })
  }

  private async getSettingsForHouseholdOrDefault (householdId: string): Promise<HealthCycleSettings> {
    const settings = await this.prisma.healthCycleSettings.findUnique({
      where: { householdId }
    })

    return settings ?? this.createDefaultSettingsSnapshot(householdId)
  }

  private createDefaultSettingsSnapshot (householdId: string): HealthCycleSettings {
    const now = new Date(0)

    return {
      id: 'default-health-cycle-settings',
      householdId,
      mode: HealthCycleMode.period,
      timezone: BUSINESS_TIMEZONE,
      averageCycleDays: 28,
      averagePeriodDays: 5,
      smartPredictionEnabled: true,
      autoFillEnabled: false,
      reminders: DEFAULT_REMINDERS as unknown as Prisma.JsonValue,
      lastUpdatedByUserId: null,
      createdAt: now,
      updatedAt: now
    }
  }

  private async findPeriods (householdId: string) {
    return this.prisma.healthCyclePeriod.findMany({
      where: { householdId },
      orderBy: [
        { startDate: 'desc' },
        { createdAt: 'desc' }
      ]
    })
  }

  private async getScopedPeriodOrThrow (householdId: string, periodId: string) {
    const period = await this.prisma.healthCyclePeriod.findFirst({
      where: {
        id: periodId,
        householdId
      }
    })
    if (!period) {
      throw new NotFoundException('Health-cycle period was not found in the current household.')
    }
    return period
  }

  private normalizeCreatePeriod (
    dto: CreateHealthCyclePeriodDto,
    settings?: HealthCycleSettings
  ): PeriodWritable {
    const start = this.parseDateOnly(dto.startDate, 'startDate')
    const end = dto.endDate ? this.parseDateOnly(dto.endDate, 'endDate') : null
    if (end && end.epochDay < start.epochDay) {
      throw new BadRequestException('endDate must not be earlier than startDate.')
    }
    const cycleDays = dto.cycleDays ?? settings?.averageCycleDays ?? 28
    const periodDays = dto.periodDays ?? (end ? Math.max(end.epochDay - start.epochDay + 1, 1) : settings?.averagePeriodDays ?? 5)
    return {
      startDate: this.toUtcDate(start),
      endDate: end ? this.toUtcDate(end) : null,
      cycleDays,
      periodDays,
      note: this.normalizeOptionalText(dto.note),
      source: dto.source ?? HealthCyclePeriodSource.manual
    }
  }

  private buildQuickDailyLogUpdateData (dto: QuickHealthCycleDailyLogDto): DailyLogWritable {
    const data: DailyLogWritable = {}
    if (dto.flowLevel !== undefined) {
      data.flowLevel = dto.flowLevel
    }
    if (dto.flowColor !== undefined) {
      data.flowColor = dto.flowColor
    }
    if (dto.painLevel !== undefined) {
      data.painLevel = dto.painLevel
    }
    if (dto.mood !== undefined) {
      data.mood = this.normalizeOptionalText(dto.mood)
    }
    if (dto.symptoms !== undefined) {
      data.symptoms = this.normalizeStringList(dto.symptoms)
    }
    if (dto.weight !== undefined) {
      data.weight = this.toDecimal(dto.weight)
    }
    if (dto.note !== undefined) {
      data.note = this.normalizeOptionalText(dto.note)
    }
    return data
  }

  private buildFullDailyLogData (dto: UpsertHealthCycleDailyLogDto): DailyLogWritable {
    return {
      flowLevel: dto.flowLevel ?? null,
      flowColor: dto.flowColor ?? null,
      painLevel: dto.painLevel ?? null,
      mood: this.normalizeOptionalText(dto.mood),
      symptoms: this.normalizeStringList(dto.symptoms ?? []),
      dischargeType: this.normalizeOptionalText(dto.dischargeType),
      sexualActivity: dto.sexualActivity ?? null,
      bbt: dto.bbt === undefined ? null : this.toDecimal(dto.bbt),
      weight: dto.weight === undefined ? null : this.toDecimal(dto.weight),
      note: this.normalizeOptionalText(dto.note)
    }
  }

  private hasQuickContent (data: DailyLogWritable) {
    return Object.values(data).some(value => {
      if (Array.isArray(value)) {
        return value.length > 0
      }
      return value !== undefined && value !== null && value !== ''
    })
  }

  private async getWeightSummaryForHousehold (
    householdId: string,
    target: BusinessDate
  ): Promise<WeightSummaryResponseDto> {
    const [current, previous] = await Promise.all([
      this.prisma.healthCycleDailyLog.findFirst({
        where: {
          householdId,
          logDate: this.toUtcDate(target),
          weight: { not: null }
        }
      }),
      this.prisma.healthCycleDailyLog.findFirst({
        where: {
          householdId,
          logDate: { lt: this.toUtcDate(target) },
          weight: { not: null }
        },
        orderBy: [
          { logDate: 'desc' },
          { createdAt: 'desc' }
        ]
      })
    ])
    const currentWeight = current?.weight ? Number(current.weight) : null
    const previousWeight = previous?.weight ? Number(previous.weight) : null
    const value = currentWeight !== null && previousWeight !== null
      ? this.round(currentWeight - previousWeight, 2)
      : null
    const direction = value === null ? 'unknown' : value > 0 ? 'up' : value < 0 ? 'down' : 'same'

    return {
      logDate: target.value,
      unit: 'kg',
      current: {
        date: current ? this.formatDateOnly(current.logDate) : null,
        weight: currentWeight
      },
      previous: {
        date: previous ? this.formatDateOnly(previous.logDate) : null,
        weight: previousWeight
      },
      change: {
        value,
        direction
      },
      hasCurrentWeight: currentWeight !== null
    }
  }

  private async getTrendsForHousehold (
    householdId: string,
    today: BusinessDate,
    settings: HealthCycleSettings
  ): Promise<HealthCycleTrendsResponseDto> {
    const [periods, logs] = await Promise.all([
      this.findPeriods(householdId),
      this.prisma.healthCycleDailyLog.findMany({
        where: { householdId },
        orderBy: [
          { logDate: 'desc' },
          { createdAt: 'desc' }
        ],
        take: 180
      })
    ])
    const observedPeriods = this.filterObservedPeriods(periods)
    const stats = this.calculateStats(observedPeriods, settings)
    const symptomCounter = new Map<string, number>()
    const moodCounter = new Map<string, number>()
    const painCounter = new Map<string, number>()
    const recentPainCounter = new Map<string, number>()

    for (const log of logs) {
      for (const symptom of log.symptoms) {
        symptomCounter.set(symptom, (symptomCounter.get(symptom) ?? 0) + 1)
      }
      if (log.mood) {
        moodCounter.set(log.mood, (moodCounter.get(log.mood) ?? 0) + 1)
      }
      if (log.painLevel !== null) {
        painCounter.set(log.painLevel, (painCounter.get(log.painLevel) ?? 0) + 1)
        if (today.epochDay - this.parseDateOnly(this.formatDateOnly(log.logDate), 'logDate').epochDay <= 30) {
          recentPainCounter.set(log.painLevel, (recentPainCounter.get(log.painLevel) ?? 0) + 1)
        }
      }
    }

    return {
      symptomFrequency: this.topCounts(symptomCounter).map(item => ({
        symptom: item.name,
        count: item.count
      })),
      moodDistribution: this.topCounts(moodCounter).map(item => ({
        mood: item.name,
        count: item.count
      })),
      painTrend: {
        loggedDays: [...painCounter.values()].reduce((total, value) => total + value, 0),
        recentLoggedDays: [...recentPainCounter.values()].reduce((total, value) => total + value, 0),
        none: painCounter.get(HealthCyclePainLevel.none) ?? 0,
        mild: painCounter.get(HealthCyclePainLevel.mild) ?? 0,
        moderate: painCounter.get(HealthCyclePainLevel.moderate) ?? 0,
        severe: painCounter.get(HealthCyclePainLevel.severe) ?? 0,
        extreme: painCounter.get(HealthCyclePainLevel.extreme) ?? 0
      },
      cycleTrend: {
        averageCycleDays: stats.averageCycleDays,
        averagePeriodDays: stats.averagePeriodDays,
        isIrregular: stats.isIrregular,
        confidence: stats.confidence,
        confidenceLevel: stats.confidenceLevel
      },
      loggingSummary: {
        last30Days: logs.filter(log => today.epochDay - this.parseDateOnly(this.formatDateOnly(log.logDate), 'logDate').epochDay <= 30).length,
        totalLogDays: logs.length,
        lastLoggedAt: logs[0] ? this.formatDateOnly(logs[0].logDate) : null
      },
      recentPeriods: observedPeriods.slice(0, 24).map(period => this.toPeriodResponse(period))
    }
  }

  private buildHouseholdForecast (
    settings: HealthCycleSettings,
    periods: HealthCyclePeriod[]
  ): ForecastSnapshot | null {
    // Predicted placeholders mirror a forecast and must never feed the statistics that
    // produce the next forecast, or the model would launder its own guesses as observations.
    const observed = periods.filter(period => period.source !== HealthCyclePeriodSource.predicted)
    if (!observed.length) {
      return null
    }
    const stats = this.calculateStats(observed, settings)
    const latest = observed[0]
    const cycleDays = settings.smartPredictionEnabled ? stats.averageCycleDays : settings.averageCycleDays
    const periodDays = settings.smartPredictionEnabled ? stats.averagePeriodDays : settings.averagePeriodDays
    return this.buildForecastFromInputs(
      this.formatDateOnly(latest.startDate),
      cycleDays || latest.cycleDays,
      periodDays || latest.periodDays,
      stats.confidence,
      'internal_model',
      stats
    )
  }

  private buildForecastFromInputs (
    startDateInput: string,
    cycleDays: number,
    periodDays: number,
    confidence: number,
    source: string,
    stats?: Partial<ForecastStats>
  ): ForecastSnapshot {
    const start = this.parseDateOnly(startDateInput, 'startDate')
    const periodEnd = this.addDays(start, Math.max(periodDays, 1) - 1)
    const nextPeriodStart = this.addDays(start, Math.max(cycleDays, 1))
    const nextPeriodEnd = this.addDays(nextPeriodStart, Math.max(periodDays, 1) - 1)
    const ovulation = this.addDays(nextPeriodStart, -14)
    const rawFertileStart = this.addDays(ovulation, -FERTILE_WINDOW_DAYS_BEFORE_OVULATION)
    const rawFertileEnd = this.addDays(ovulation, FERTILE_WINDOW_DAYS_AFTER_OVULATION)
    const minFertileStart = this.addDays(periodEnd, 1)
    const maxFertileEnd = this.addDays(nextPeriodStart, -1)
    const fertileStart = rawFertileStart.epochDay < minFertileStart.epochDay ? minFertileStart : rawFertileStart
    const fertileEnd = rawFertileEnd.epochDay > maxFertileEnd.epochDay ? maxFertileEnd : rawFertileEnd
    const follicularStart = this.addDays(periodEnd, 1)
    const follicularEnd = this.addDays(fertileStart, -1)
    const lutealStart = this.addDays(fertileEnd, 1)
    const lutealEnd = this.addDays(nextPeriodStart, -1)
    const confidenceLevel = stats?.confidenceLevel ?? (confidence >= 0.8 ? 'high' : confidence >= 0.6 ? 'medium' : 'low')
    const isIrregular = stats?.isIrregular ?? false
    const message = stats?.guidance ?? (confidenceLevel === 'low'
      ? '记录样本还少，建议继续记录经期与症状。'
      : confidenceLevel === 'medium'
        ? '最近几次记录还在收敛，预测会继续修正。'
        : '近期记录稳定，可作为日常参考。')

    return {
      source,
      currentPeriodStart: start.value,
      currentPeriodEnd: periodEnd.value,
      nextPeriodStart: nextPeriodStart.value,
      nextPeriodEnd: nextPeriodEnd.value,
      ovulationDate: ovulation.value,
      fertileWindowStart: fertileStart.value,
      fertileWindowEnd: fertileEnd.value,
      follicularPhaseStart: follicularStart.value,
      follicularPhaseEnd: follicularEnd.value,
      lutealPhaseStart: lutealStart.value,
      lutealPhaseEnd: lutealEnd.value,
      cycleDays,
      periodDays,
      confidence: this.round(confidence, 3),
      confidenceLevel,
      isIrregular,
      message,
      algorithmVersion: ALGORITHM_VERSION
    }
  }

  private calculateStats (
    periods: HealthCyclePeriod[],
    settings: HealthCycleSettings
  ): ForecastStats {
    const ascending = [...periods].sort((left, right) => left.startDate.getTime() - right.startDate.getTime())
    const cycleLengths: number[] = []
    for (let index = 1; index < ascending.length; index += 1) {
      const previous = this.parseDateOnly(this.formatDateOnly(ascending[index - 1].startDate), 'startDate')
      const current = this.parseDateOnly(this.formatDateOnly(ascending[index].startDate), 'startDate')
      cycleLengths.push(current.epochDay - previous.epochDay)
    }
    if (!cycleLengths.length && ascending.length) {
      cycleLengths.push(ascending[ascending.length - 1].cycleDays || settings.averageCycleDays)
    }

    const periodLengths = ascending.slice(-6).map(period => {
      if (period.endDate) {
        const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
        const end = this.parseDateOnly(this.formatDateOnly(period.endDate), 'endDate')
        return Math.max(end.epochDay - start.epochDay + 1, 1)
      }
      return period.periodDays || settings.averagePeriodDays
    })

    const recentCycleLengths = cycleLengths.slice(-8)
    const filteredCycleLengths = this.filterCycleOutliers(recentCycleLengths)
    const averageCycleDays = filteredCycleLengths.length
      ? this.weightedAverage(filteredCycleLengths.slice(-6))
      : settings.averageCycleDays
    const averagePeriodDays = periodLengths.length
      ? this.weightedAverage(periodLengths.slice(-6))
      : settings.averagePeriodDays
    const deviation = filteredCycleLengths.length > 1 ? this.standardDeviation(filteredCycleLengths) : 0
    const cycleRange = filteredCycleLengths.length > 1 ? Math.max(...filteredCycleLengths) - Math.min(...filteredCycleLengths) : 0
    const isIrregular = cycleRange >= 7 || deviation >= 4 || filteredCycleLengths.length < recentCycleLengths.length
    const stabilityScore = averageCycleDays > 0
      ? Math.max(0, 1 - (deviation / averageCycleDays))
      : 0
    const confidence = this.clamp(
      0.38 + Math.min(filteredCycleLengths.length, 6) * 0.08 + stabilityScore * 0.18 - (isIrregular ? 0.12 : 0),
      0.2,
      0.96
    )
    const confidenceLevel = confidence >= 0.8 ? 'high' : confidence >= 0.6 ? 'medium' : 'low'
    const guidance = confidenceLevel === 'low' || isIrregular
      ? '近期周期波动偏大，排卵日和普通日只适合做参考。'
      : confidenceLevel === 'medium'
        ? '最近有波动，建议继续记录几次经期让预测更贴近你。'
        : '近期记录稳定，可作为日常参考。'

    return {
      cycleLengths: filteredCycleLengths,
      periodLengths,
      averageCycleDays,
      averagePeriodDays,
      stabilityScore: this.round(stabilityScore, 3),
      confidence: this.round(confidence, 3),
      confidenceLevel,
      isIrregular,
      guidance,
      recordsCount: periods.length
    }
  }

  private buildTodayReminders (forecast: ForecastSnapshot, today: BusinessDate): ReminderItemDto[] {
    const start = this.parseDateOnly(forecast.currentPeriodStart, 'currentPeriodStart')
    const periodEnd = this.parseDateOnly(forecast.currentPeriodEnd, 'currentPeriodEnd')
    const nextPeriodStart = this.parseDateOnly(forecast.nextPeriodStart, 'nextPeriodStart')
    const ovulation = this.parseDateOnly(forecast.ovulationDate, 'ovulationDate')
    const fertileStart = this.parseDateOnly(forecast.fertileWindowStart, 'fertileWindowStart')
    const fertileEnd = this.parseDateOnly(forecast.fertileWindowEnd, 'fertileWindowEnd')
    const lutealStart = this.parseDateOnly(forecast.lutealPhaseStart, 'lutealPhaseStart')
    const lutealEnd = this.parseDateOnly(forecast.lutealPhaseEnd, 'lutealPhaseEnd')

    if (start.epochDay <= today.epochDay && today.epochDay <= periodEnd.epochDay) {
      const dayNumber = today.epochDay - start.epochDay + 1
      return [this.reminder(today.value, 'period_ongoing', '经期中', `今天是经期第${dayNumber}天，尽量轻一点安排。`)]
    }
    if (today.epochDay > nextPeriodStart.epochDay) {
      const delayedDays = today.epochDay - nextPeriodStart.epochDay
      return [this.reminder(today.value, 'delayed', '推迟观察', `本次月经已推迟 ${delayedDays} 天，先继续观察。`)]
    }
    if (today.epochDay === nextPeriodStart.epochDay) {
      return [this.reminder(today.value, 'period_start', '预计经期开始', '今天可能是月经开始日，可以提前准备。')]
    }
    if (today.epochDay === ovulation.epochDay) {
      return [this.reminder(today.value, 'ovulation', '预测排卵日', '今天是预测排卵日，留意体感变化。')]
    }
    if (fertileStart.epochDay <= today.epochDay && today.epochDay <= fertileEnd.epochDay) {
      return [this.reminder(today.value, 'fertile', '排卵窗口期', '现在在排卵窗口期。')]
    }
    if (lutealStart.epochDay <= today.epochDay && today.epochDay <= lutealEnd.epochDay) {
      const daysUntilPeriod = Math.max(nextPeriodStart.epochDay - today.epochDay, 0)
      return [this.reminder(today.value, 'luteal', '黄体期', `现在是黄体期，距离预计经期还有${daysUntilPeriod}天。`)]
    }
    return []
  }

  private buildUpcomingReminders (
    forecast: ForecastSnapshot,
    settings: ReminderSettings,
    today: BusinessDate,
    days: number
  ): ReminderItemDto[] {
    const horizon = this.addDays(today, Math.max(days, 1))
    const items: ReminderItemDto[] = []
    const nextPeriodStart = this.parseDateOnly(forecast.nextPeriodStart, 'nextPeriodStart')
    const ovulation = this.parseDateOnly(forecast.ovulationDate, 'ovulationDate')
    const fertileStart = this.parseDateOnly(forecast.fertileWindowStart, 'fertileWindowStart')

    if (settings.periodStartEnabled) {
      this.pushReminder(items, this.addDays(nextPeriodStart, -settings.periodStartOffsetDays), today, horizon, 'period_start', '预计经期开始', '经期提醒快到了，可以提前准备。')
    }
    if (settings.ovulationEnabled) {
      this.pushReminder(items, this.addDays(ovulation, -settings.ovulationOffsetDays), today, horizon, 'ovulation', '排卵提醒', '排卵提醒快到了。')
    }
    if (settings.fertileWindowEnabled) {
      this.pushReminder(items, fertileStart, today, horizon, 'fertile', '排卵窗口', '排卵窗口要开始了。')
    }
    if (settings.delayedEnabled) {
      this.pushReminder(items, this.addDays(nextPeriodStart, 1), today, horizon, 'delayed', '推迟观察', '如果月经还没来，这天开始进入推迟观察。')
    }
    if (settings.dailySummaryEnabled) {
      for (let offset = 0; offset < Math.min(days, 7); offset += 1) {
        const target = this.addDays(today, offset)
        this.pushReminder(items, target, today, horizon, 'daily_summary', '每日记录', '今天也记一笔，预测会更贴近你。')
      }
    }
    return items.sort((left, right) => left.date.localeCompare(right.date) || (REMINDER_PRIORITY[right.type] ?? 0) - (REMINDER_PRIORITY[left.type] ?? 0))
  }

  private pushReminder (
    items: ReminderItemDto[],
    target: BusinessDate,
    today: BusinessDate,
    horizon: BusinessDate,
    type: string,
    title: string,
    message: string
  ) {
    if (target.epochDay < today.epochDay || target.epochDay > horizon.epochDay) {
      return
    }
    items.push(this.reminder(target.value, type, title, message))
  }

  private reminder (date: string, type: string, title: string, message: string): ReminderItemDto {
    return {
      date,
      type,
      title,
      message
    }
  }

  private selectPrimaryReminder (items: ReminderItemDto[]) {
    if (!items.length) {
      return null
    }
    return [...items].sort((left, right) => (REMINDER_PRIORITY[right.type] ?? 0) - (REMINDER_PRIORITY[left.type] ?? 0))[0]
  }

  private buildHeadline (
    primary: ReminderItemDto | null,
    forecast: ForecastSnapshot | null,
    todayLog: HealthCycleDailyLog | null,
    weightSummary: WeightSummaryResponseDto
  ) {
    const parts: string[] = []
    if (primary) {
      parts.push(primary.message)
    }
    if (forecast) {
      parts.push(`下次经期预计在 ${forecast.nextPeriodStart}。`)
      if (forecast.confidenceLevel === 'low' || forecast.isIrregular) {
        parts.push('这次预测波动偏大，适合参考。')
      }
    }
    parts.push(todayLog ? '今天已经有记录了。' : '今天还没记录，可以顺手补一笔。')
    if (weightSummary.previous.weight !== null) {
      parts.push(`上一次记录体重是 ${weightSummary.previous.weight}kg（${weightSummary.previous.date}）。`)
    }
    return parts.join(' ')
  }

  private toSettingsResponse (settings: HealthCycleSettings): HealthCycleSettingsResponseDto {
    return {
      mode: settings.mode,
      timezone: settings.timezone,
      averageCycleDays: settings.averageCycleDays,
      averagePeriodDays: settings.averagePeriodDays,
      smartPredictionEnabled: settings.smartPredictionEnabled,
      autoFillEnabled: settings.autoFillEnabled,
      reminders: this.normalizeReminderSettings(settings.reminders)
    }
  }

  private toDailyLogResponse (log: HealthCycleDailyLog): HealthCycleDailyLogResponseDto {
    return {
      logDate: this.formatDateOnly(log.logDate),
      flowLevel: log.flowLevel,
      flowColor: log.flowColor,
      painLevel: log.painLevel,
      mood: log.mood,
      symptoms: log.symptoms,
      dischargeType: log.dischargeType,
      sexualActivity: log.sexualActivity,
      bbt: log.bbt ? Number(log.bbt) : null,
      weight: log.weight ? Number(log.weight) : null,
      note: log.note,
      createdAt: log.createdAt.toISOString(),
      updatedAt: log.updatedAt.toISOString()
    }
  }

  private toPeriodResponse (period: HealthCyclePeriod): HealthCyclePeriodResponseDto {
    return {
      id: period.id,
      startDate: this.formatDateOnly(period.startDate),
      endDate: period.endDate ? this.formatDateOnly(period.endDate) : null,
      cycleDays: period.cycleDays,
      periodDays: period.periodDays,
      note: period.note,
      source: period.source,
      createdAt: period.createdAt.toISOString(),
      updatedAt: period.updatedAt.toISOString()
    }
  }

  private toForecastResponse (forecast: ForecastSnapshot): HealthCycleForecastResponseDto {
    return {
      source: forecast.source,
      nextPeriodStart: forecast.nextPeriodStart,
      nextPeriodEnd: forecast.nextPeriodEnd,
      ovulationDate: forecast.ovulationDate,
      fertileWindow: {
        startDate: forecast.fertileWindowStart,
        endDate: forecast.fertileWindowEnd
      },
      confidence: forecast.confidence,
      confidenceLevel: forecast.confidenceLevel,
      isIrregular: forecast.isIrregular,
      message: forecast.message
    }
  }

  private sortPeriodsAscending (periods: HealthCyclePeriod[]) {
    return [...periods].sort((left, right) => left.startDate.getTime() - right.startDate.getTime() || left.createdAt.getTime() - right.createdAt.getTime())
  }

  private filterObservedPeriods (periods: HealthCyclePeriod[]) {
    return periods.filter(period => period.source !== HealthCyclePeriodSource.predicted)
  }

  private findPeriodCoveringDate (
    periods: HealthCyclePeriod[],
    day: BusinessDate,
    settings: HealthCycleSettings
  ) {
    return periods.find(period => {
      const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
      const end = this.resolvePeriodEnd(period, periods, settings)
      return start.epochDay <= day.epochDay && day.epochDay <= end.epochDay
    }) ?? null
  }

  private resolvePeriodEnd (
    period: HealthCyclePeriod,
    periods: HealthCyclePeriod[],
    settings: HealthCycleSettings
  ): BusinessDate {
    if (period.endDate) {
      return this.parseDateOnly(this.formatDateOnly(period.endDate), 'endDate')
    }
    const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
    const next = periods.find(candidate => candidate.startDate.getTime() > period.startDate.getTime())
    const defaultEnd = this.addDays(start, Math.max(settings.averagePeriodDays, 1) - 1)
    if (next) {
      const latestAllowed = this.addDays(this.parseDateOnly(this.formatDateOnly(next.startDate), 'startDate'), -1)
      return defaultEnd.epochDay <= latestAllowed.epochDay ? defaultEnd : latestAllowed
    }
    return defaultEnd
  }

  /**
   * 统一计算某一天在日历上的阶段标签与周期详情：
   * - 真实经期内：直接归为月经期；
   * - 首次记录之前：返回空（不虚构卵泡期第 1 天）；
   * - 历史两次真实经期之间：按该次真实周期独立反推排卵日与易孕期；
   * - 最近一次经期之后：到期未记且在今天及以前显示推迟观察，未来日期按多周期循环投射。
   */
  private resolveDayCycleInfo (
    day: BusinessDate,
    today: BusinessDate,
    coveringPeriod: HealthCyclePeriod | null,
    observedAscending: HealthCyclePeriod[],
    forecast: ForecastSnapshot | null,
    settings: HealthCycleSettings
  ): { phase: CalendarPhase; cyclePhase: HealthCyclePhaseDto | null } {
    if (coveringPeriod) {
      const start = this.parseDateOnly(this.formatDateOnly(coveringPeriod.startDate), 'startDate')
      const end = this.resolvePeriodEnd(coveringPeriod, observedAscending, settings)
      return {
        phase: 'period',
        cyclePhase: this.cyclePhase(
          'menstrual',
          Math.max(day.epochDay - start.epochDay + 1, 1),
          start,
          end
        )
      }
    }

    if (!forecast || !observedAscending.length) {
      return {
        phase: 'ordinary_reference',
        cyclePhase: null
      }
    }

    const firstStart = this.parseDateOnly(this.formatDateOnly(observedAscending[0].startDate), 'startDate')
    if (day.epochDay < firstStart.epochDay) {
      return {
        phase: 'ordinary_reference',
        cyclePhase: null
      }
    }

    // 检查是否落在两次真实历史经期之间
    for (let index = 0; index < observedAscending.length - 1; index += 1) {
      const current = observedAscending[index]
      const next = observedAscending[index + 1]
      const currentStart = this.parseDateOnly(this.formatDateOnly(current.startDate), 'startDate')
      const currentEnd = this.resolvePeriodEnd(current, observedAscending, settings)
      const nextStart = this.parseDateOnly(this.formatDateOnly(next.startDate), 'startDate')
      if (day.epochDay > currentEnd.epochDay && day.epochDay < nextStart.epochDay) {
        return this.resolveNonMenstrualCyclePhase(day, currentStart, currentEnd, nextStart)
      }
    }

    const latest = observedAscending[observedAscending.length - 1]
    const latestStart = this.parseDateOnly(this.formatDateOnly(latest.startDate), 'startDate')
    const latestEnd = this.resolvePeriodEnd(latest, observedAscending, settings)
    const firstNextStart = this.parseDateOnly(forecast.nextPeriodStart, 'nextPeriodStart')
    const cycleDays = Math.max(forecast.cycleDays, 15)
    const periodDays = Math.max(forecast.periodDays, 1)

    // 处于当前真实周期的经期后半段（未到下次预计经期）
    if (day.epochDay > latestEnd.epochDay && day.epochDay < firstNextStart.epochDay) {
      return this.resolveNonMenstrualCyclePhase(day, latestStart, latestEnd, firstNextStart)
    }

    // 已经到达或超过下次预计经期开始日
    if (day.epochDay >= firstNextStart.epochDay) {
      const cycleIndex = Math.floor((day.epochDay - firstNextStart.epochDay) / cycleDays)
      const projectedStart = this.addDays(firstNextStart, cycleIndex * cycleDays)
      const projectedPeriodEnd = this.addDays(projectedStart, periodDays - 1)
      const projectedNextStart = this.addDays(projectedStart, cycleDays)
      const inPredictedPeriod = day.epochDay >= projectedStart.epochDay && day.epochDay <= projectedPeriodEnd.epochDay

      // 今天及以前：预计经期开始当天显示预计经期，次日起未记录则进入推迟观察
      if (day.epochDay <= today.epochDay) {
        if (day.epochDay === firstNextStart.epochDay) {
          return {
            phase: 'predicted_period',
            cyclePhase: this.cyclePhase('predicted_period', 1, projectedStart, projectedPeriodEnd)
          }
        }
        const delayedDays = day.epochDay - firstNextStart.epochDay
        return {
          phase: inPredictedPeriod && cycleIndex === 0 ? 'predicted_period' : 'ordinary_reference',
          cyclePhase: this.cyclePhase(
            'delayed',
            null,
            firstNextStart,
            null,
            `预计经期已推迟 ${delayedDays} 天，如果来了记得记录哦。`
          )
        }
      }

      // 未来日期：支持多周期循环投射，绝不标记为推迟
      if (inPredictedPeriod) {
        return {
          phase: 'predicted_period',
          cyclePhase: this.cyclePhase(
            'predicted_period',
            day.epochDay - projectedStart.epochDay + 1,
            projectedStart,
            projectedPeriodEnd
          )
        }
      }

      return this.resolveNonMenstrualCyclePhase(day, projectedStart, projectedPeriodEnd, projectedNextStart)
    }

    return {
      phase: 'ordinary_reference',
      cyclePhase: null
    }
  }

  private resolveNonMenstrualCyclePhase (
    day: BusinessDate,
    cycleStart: BusinessDate,
    periodEnd: BusinessDate,
    nextCycleStart: BusinessDate
  ): { phase: CalendarPhase; cyclePhase: HealthCyclePhaseDto } {
    const cycleDay = Math.max(day.epochDay - cycleStart.epochDay + 1, 1)
    const ovulation = this.addDays(nextCycleStart, -14)
    const minFertileStart = this.addDays(periodEnd, 1)
    const maxFertileEnd = this.addDays(nextCycleStart, -1)
    const rawFertileStart = this.addDays(ovulation, -FERTILE_WINDOW_DAYS_BEFORE_OVULATION)
    const rawFertileEnd = this.addDays(ovulation, FERTILE_WINDOW_DAYS_AFTER_OVULATION)
    const fertileStart = rawFertileStart.epochDay < minFertileStart.epochDay ? minFertileStart : rawFertileStart
    const fertileEnd = rawFertileEnd.epochDay > maxFertileEnd.epochDay ? maxFertileEnd : rawFertileEnd
    const premenstrualStart = this.addDays(nextCycleStart, -PREMENSTRUAL_WINDOW_DAYS)

    if (ovulation.epochDay > periodEnd.epochDay && ovulation.epochDay < nextCycleStart.epochDay && day.epochDay === ovulation.epochDay) {
      return {
        phase: 'ovulation',
        cyclePhase: this.cyclePhase('ovulation', cycleDay, ovulation, ovulation)
      }
    }

    if (fertileStart.epochDay <= fertileEnd.epochDay && day.epochDay >= fertileStart.epochDay && day.epochDay <= fertileEnd.epochDay) {
      return {
        phase: 'fertile_window',
        cyclePhase: this.cyclePhase('fertile_window', cycleDay, fertileStart, fertileEnd)
      }
    }

    if (day.epochDay < fertileStart.epochDay) {
      const follicularEnd = this.addDays(fertileStart, -1)
      return {
        phase: 'ordinary_reference',
        cyclePhase: this.cyclePhase('follicular', cycleDay, minFertileStart, follicularEnd.epochDay >= minFertileStart.epochDay ? follicularEnd : minFertileStart)
      }
    }

    if (day.epochDay >= premenstrualStart.epochDay && day.epochDay < nextCycleStart.epochDay) {
      return {
        phase: 'ordinary_reference',
        cyclePhase: this.cyclePhase('premenstrual', cycleDay, premenstrualStart, maxFertileEnd)
      }
    }

    const lutealStart = this.addDays(fertileEnd, 1)
    const lutealEnd = this.addDays(premenstrualStart, -1)
    return {
      phase: 'ordinary_reference',
      cyclePhase: this.cyclePhase('luteal', cycleDay, lutealStart, lutealEnd.epochDay >= lutealStart.epochDay ? lutealEnd : lutealStart)
    }
  }

  private buildCalendarSummary (
    today: BusinessDate,
    observedAscending: HealthCyclePeriod[],
    forecast: ForecastSnapshot | null,
    settings: HealthCycleSettings
  ): HealthCycleCalendarSummaryDto {
    const averageCycleDays = forecast?.cycleDays ?? settings.averageCycleDays
    const averagePeriodDays = forecast?.periodDays ?? settings.averagePeriodDays

    if (!forecast || !observedAscending.length) {
      return {
        statusKey: 'empty',
        headline: '记录第一次经期，开启周期预测',
        subtext: '在日历上选中日期，点「大姨妈来了」即可开始记录',
        nextPeriodStart: null,
        daysUntilNextPeriod: null,
        delayedDays: null,
        currentPeriodDay: null,
        averageCycleDays,
        averagePeriodDays
      }
    }

    const coveringPeriod = this.findPeriodCoveringDate(observedAscending, today, settings)
    const nextPeriodStart = this.parseDateOnly(forecast.nextPeriodStart, 'nextPeriodStart')

    if (coveringPeriod) {
      const start = this.parseDateOnly(this.formatDateOnly(coveringPeriod.startDate), 'startDate')
      const currentPeriodDay = Math.max(today.epochDay - start.epochDay + 1, 1)
      return {
        statusKey: 'menstrual',
        headline: `经期第 ${currentPeriodDay} 天`,
        subtext: `始于 ${this.formatMonthDay(start)} · 平均经期 ${averagePeriodDays} 天`,
        nextPeriodStart: nextPeriodStart.value,
        daysUntilNextPeriod: Math.max(nextPeriodStart.epochDay - today.epochDay, 0),
        delayedDays: null,
        currentPeriodDay,
        averageCycleDays,
        averagePeriodDays
      }
    }

    if (today.epochDay > nextPeriodStart.epochDay) {
      const delayedDays = today.epochDay - nextPeriodStart.epochDay
      return {
        statusKey: 'delayed',
        headline: `预计经期已推迟 ${delayedDays} 天`,
        subtext: `原预计 ${this.formatMonthDay(nextPeriodStart)} 开始 · 来了记得补记一笔`,
        nextPeriodStart: nextPeriodStart.value,
        daysUntilNextPeriod: 0,
        delayedDays,
        currentPeriodDay: null,
        averageCycleDays,
        averagePeriodDays
      }
    }

    if (today.epochDay === nextPeriodStart.epochDay) {
      return {
        statusKey: 'predicted_period',
        headline: '预计今天开始经期',
        subtext: `平均周期 ${averageCycleDays} 天 · 记得提前准备`,
        nextPeriodStart: nextPeriodStart.value,
        daysUntilNextPeriod: 0,
        delayedDays: null,
        currentPeriodDay: null,
        averageCycleDays,
        averagePeriodDays
      }
    }

    const daysUntilNextPeriod = nextPeriodStart.epochDay - today.epochDay
    const resolvedToday = this.resolveDayCycleInfo(today, today, null, observedAscending, forecast, settings)
    const statusKey = resolvedToday.cyclePhase?.key ?? 'follicular'

    if (statusKey === 'ovulation') {
      return {
        statusKey,
        headline: '今天是预计排卵日',
        subtext: `距下次经期还有 ${daysUntilNextPeriod} 天 · 预计 ${this.formatMonthDay(nextPeriodStart)}`,
        nextPeriodStart: nextPeriodStart.value,
        daysUntilNextPeriod,
        delayedDays: null,
        currentPeriodDay: null,
        averageCycleDays,
        averagePeriodDays
      }
    }

    const phaseText = resolvedToday.cyclePhase?.label ? `当前处于${resolvedToday.cyclePhase.label}` : `平均周期 ${averageCycleDays} 天`
    return {
      statusKey,
      headline: `距离下次经期还有 ${daysUntilNextPeriod} 天`,
      subtext: `${phaseText} · 预计 ${this.formatMonthDay(nextPeriodStart)} 开始`,
      nextPeriodStart: nextPeriodStart.value,
      daysUntilNextPeriod,
      delayedDays: null,
      currentPeriodDay: null,
      averageCycleDays,
      averagePeriodDays
    }
  }

  private cyclePhase (
    key: HealthCyclePhaseKey,
    cycleDay: number | null,
    start: BusinessDate | null,
    end: BusinessDate | null,
    customDescription?: string
  ): HealthCyclePhaseDto {
    const labels: Record<HealthCyclePhaseKey, string> = {
      menstrual: '月经期',
      follicular: '卵泡期',
      fertile_window: '易孕期',
      ovulation: '排卵日',
      luteal: '黄体期',
      premenstrual: '经前期',
      predicted_period: '预计经期',
      delayed: '推迟观察'
    }
    const descriptions: Record<HealthCyclePhaseKey, string> = {
      menstrual: cycleDay ? `今天是月经期第${cycleDay}天，注意休息和保暖。` : '当前处于月经期。',
      follicular: cycleDay ? `今天是周期第${cycleDay}天，处于卵泡期。` : '当前处于卵泡期。',
      fertile_window: cycleDay ? `今天是周期第${cycleDay}天，处于易孕期。` : '当前处于易孕期。',
      ovulation: cycleDay ? `今天是周期第${cycleDay}天，预计为排卵日。` : '今天预计为排卵日。',
      luteal: cycleDay ? `今天是周期第${cycleDay}天，处于黄体期。` : '当前处于黄体期。',
      premenstrual: cycleDay ? `今天是周期第${cycleDay}天，处于经前期。` : '当前处于经前期。',
      predicted_period: cycleDay ? `预计进入下一轮月经期第${cycleDay}天。` : '预计进入下一轮月经期。',
      delayed: '预计经期已过，当前进入推迟观察。'
    }

    return {
      key,
      label: labels[key],
      cycleDay,
      description: customDescription ?? descriptions[key],
      startDate: start?.value ?? null,
      endDate: end?.value ?? null
    }
  }

  /**
   * 参照美柚经期交互状态机，为日历上的任意一天返回唯一权威操作与二次确认文案：
   * 1. 未来日期禁止记录经期；
   * 2. 经期第一天 -> 取消本次经期（删除）；经期中间日 -> 提前结束；经期最后一天 -> 只读提示；
   * 3. 上次经期结束后 1~5 天 -> 延长结束日；
   * 4. 下次经期开始前 1~(Y+4) 天 -> 提前开始日；
   * 5. 其余历史/当天空白日期 -> 新建独立经期，绝不拉长误改相邻周期。
   */
  private buildDateAction (
    day: BusinessDate,
    periods: HealthCyclePeriod[],
    settings: HealthCycleSettings,
    today: BusinessDate
  ): HealthCycleDateActionDto {
    if (day.epochDay > today.epochDay) {
      return this.action('none', '未到该日期', null, '不能记录未来的经期哦', null)
    }

    const observedPeriods = this.filterObservedPeriods(periods)
    const defaultPeriodDays = Math.max(settings.averagePeriodDays, 1)
    const defaultCycleDays = Math.max(settings.averageCycleDays, 15)
    const maxSinglePeriodDays = Math.max(defaultCycleDays - MIN_INTER_PERIOD_GAP_DAYS, 15)
    const earlyStartWindowDays = defaultPeriodDays + EARLY_START_BUFFER_DAYS

    // 兼容历史遗留的未闭合经期（endDate === null）
    const legacyOpenPeriod = [...observedPeriods].reverse().find(period => {
      if (period.endDate !== null) return false
      const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
      if (start.epochDay > day.epochDay) return false
      const nextAfterOpen = observedPeriods.find(candidate => candidate.startDate.getTime() > period.startDate.getTime())
      if (nextAfterOpen) {
        const nextStart = this.parseDateOnly(this.formatDateOnly(nextAfterOpen.startDate), 'startDate')
        if (day.epochDay >= nextStart.epochDay) return false
      }
      return true
    })
    if (legacyOpenPeriod) {
      const openStart = this.parseDateOnly(this.formatDateOnly(legacyOpenPeriod.startDate), 'startDate')
      if (day.epochDay === openStart.epochDay) {
        return this.action(
          'delete_period',
          '取消本次经期',
          legacyOpenPeriod.id,
          null,
          `确定取消 ${this.formatMonthDay(openStart)} 开始的经期记录吗？`
        )
      }
      return this.action(
        'close_open_period',
        '大姨妈走了',
        legacyOpenPeriod.id,
        null,
        `确定将本次经期结束日设为 ${this.formatMonthDay(day)} 吗？`
      )
    }

    const coveringPeriod = this.findPeriodCoveringDate(observedPeriods, day, settings)
    if (coveringPeriod) {
      const pStart = this.parseDateOnly(this.formatDateOnly(coveringPeriod.startDate), 'startDate')
      const pEnd = this.resolvePeriodEnd(coveringPeriod, observedPeriods, settings)
      if (day.epochDay === pStart.epochDay) {
        return this.action(
          'delete_period',
          '取消本次经期',
          coveringPeriod.id,
          null,
          `确定取消 ${this.formatMonthDay(pStart)} 开始的经期记录吗？`
        )
      }
      if (day.epochDay < pEnd.epochDay) {
        return this.action(
          'update_period_end',
          '大姨妈走了',
          coveringPeriod.id,
          null,
          `确定将本次经期结束日提前至 ${this.formatMonthDay(day)} 吗？`
        )
      }
      return this.action(
        'none',
        '已是经期最后一天',
        coveringPeriod.id,
        '已是本次经期最后一天，点经期中其他日期可提前结束，点第一天可取消记录',
        null
      )
    }

    const previousEnded = [...observedPeriods].reverse().find(period => {
      const end = this.resolvePeriodEnd(period, observedPeriods, settings)
      return end.epochDay < day.epochDay
    })
    const nextPeriod = observedPeriods.find(period => {
      const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
      return start.epochDay > day.epochDay
    })
    const prevStart = previousEnded ? this.parseDateOnly(this.formatDateOnly(previousEnded.startDate), 'startDate') : null
    const prevEnd = previousEnded ? this.resolvePeriodEnd(previousEnded, observedPeriods, settings) : null
    const nextStart = nextPeriod ? this.parseDateOnly(this.formatDateOnly(nextPeriod.startDate), 'startDate') : null
    const nextEnd = nextPeriod ? this.resolvePeriodEnd(nextPeriod, observedPeriods, settings) : null

    // 上次经期结束后 1~5 天内：延长上次经期结束日
    if (previousEnded && prevStart && prevEnd && day.epochDay <= prevEnd.epochDay + PERIOD_END_EDIT_WINDOW_DAYS) {
      const extendedDays = day.epochDay - prevStart.epochDay + 1
      if (extendedDays > maxSinglePeriodDays) {
        return this.action('none', '经期天数过长', null, '单次经期天数过长，请确认日期是否记错', null)
      }
      if (nextStart && nextStart.epochDay - day.epochDay - 1 < MIN_INTER_PERIOD_GAP_DAYS) {
        return this.action('none', '距下次经期过近', null, '两次经期距离过近，请先调整临近的经期记录', null)
      }
      return this.action(
        'update_previous_period_end',
        '大姨妈走了',
        previousEnded.id,
        null,
        `确定将经期结束日延长至 ${this.formatMonthDay(day)} 吗？`
      )
    }

    // 距离下次经期开始日在 (Y + 4) 天内：提前下次经期开始日
    if (nextPeriod && nextStart && nextEnd && nextStart.epochDay - day.epochDay <= earlyStartWindowDays) {
      const advancedDays = nextEnd.epochDay - day.epochDay + 1
      if (advancedDays > maxSinglePeriodDays) {
        return this.action('none', '经期天数过长', null, '单次经期天数过长，请确认日期是否记错', null)
      }
      if (prevEnd && day.epochDay - prevEnd.epochDay - 1 < MIN_INTER_PERIOD_GAP_DAYS) {
        return this.action('none', '距上次经期过近', null, '两次经期距离过近，请先调整临近的经期记录', null)
      }
      return this.action(
        'update_next_period_start',
        '大姨妈来了',
        nextPeriod.id,
        null,
        `你已在 ${this.formatMonthDay(nextStart)} 记过经期开始，确定提前到 ${this.formatMonthDay(day)} 吗？`
      )
    }

    // 其余安全空档：新建独立经期（若晚于它还存在已记录经期，则标为历史补录 insert_period_start）
    if (nextPeriod) {
      return this.action('insert_period_start', '大姨妈来了', null, null, null)
    }
    return this.action('create_period_start', '大姨妈来了', null, null, null)
  }

  private action (
    type: HealthCycleDateActionDto['type'],
    label: string,
    targetPeriodId: string | null,
    disabledReason: string | null = null,
    confirmMessage: string | null = null
  ): HealthCycleDateActionDto {
    return {
      type,
      label,
      targetPeriodId,
      disabledReason,
      confirmMessage
    }
  }

  private formatMonthDay (date: BusinessDate) {
    return `${date.month}月${date.day}日`
  }

  private async recomputePeriodCaches (
    householdId: string,
    settings: HealthCycleSettings,
    userId: string
  ) {
    const periods = this.sortPeriodsAscending(await this.findPeriods(householdId))
    await Promise.all(periods.map((period, index) => {
      const start = this.parseDateOnly(this.formatDateOnly(period.startDate), 'startDate')
      const next = periods[index + 1]
      const end = period.endDate ? this.parseDateOnly(this.formatDateOnly(period.endDate), 'endDate') : null
      const cycleDays = next
        ? Math.max(this.parseDateOnly(this.formatDateOnly(next.startDate), 'startDate').epochDay - start.epochDay, 1)
        : Math.max(settings.averageCycleDays, 1)
      const periodDays = end
        ? this.calculateInclusiveDays(start, end)
        : Math.max(settings.averagePeriodDays, 1)

      if (period.cycleDays === cycleDays && period.periodDays === periodDays) {
        return Promise.resolve(period)
      }
      return this.prisma.healthCyclePeriod.update({
        where: { id: period.id },
        data: {
          cycleDays,
          periodDays,
          lastUpdatedByUserId: userId
        }
      })
    }))
    return this.sortPeriodsAscending(await this.findPeriods(householdId))
  }

  private normalizeReminderSettings (value: unknown): ReminderSettings {
    const source = typeof value === 'object' && value !== null ? value as Partial<ReminderSettings> : {}
    const quietHours = typeof source.quietHours === 'object' && source.quietHours !== null
      ? source.quietHours
      : DEFAULT_REMINDERS.quietHours
    return {
      periodStartEnabled: source.periodStartEnabled ?? DEFAULT_REMINDERS.periodStartEnabled,
      periodStartOffsetDays: source.periodStartOffsetDays ?? DEFAULT_REMINDERS.periodStartOffsetDays,
      ovulationEnabled: source.ovulationEnabled ?? DEFAULT_REMINDERS.ovulationEnabled,
      ovulationOffsetDays: source.ovulationOffsetDays ?? DEFAULT_REMINDERS.ovulationOffsetDays,
      fertileWindowEnabled: source.fertileWindowEnabled ?? DEFAULT_REMINDERS.fertileWindowEnabled,
      delayedEnabled: source.delayedEnabled ?? DEFAULT_REMINDERS.delayedEnabled,
      dailySummaryEnabled: source.dailySummaryEnabled ?? DEFAULT_REMINDERS.dailySummaryEnabled,
      quietHours: {
        start: quietHours.start ?? DEFAULT_REMINDERS.quietHours.start,
        end: quietHours.end ?? DEFAULT_REMINDERS.quietHours.end
      }
    }
  }

  private mergeReminderSettings (
    existing: unknown,
    update: NonNullable<UpdateHealthCycleSettingsDto['reminders']>
  ): ReminderSettings {
    const current = this.normalizeReminderSettings(existing)
    return {
      ...current,
      ...update,
      quietHours: {
        ...current.quietHours,
        ...(update.quietHours ?? {})
      }
    }
  }

  private normalizeTimezone (timezone: string) {
    const normalized = timezone.trim()
    if (!normalized) {
      throw new BadRequestException('timezone is required.')
    }
    return normalized
  }

  private normalizeOptionalText (value: string | null | undefined) {
    if (value === undefined || value === null) {
      return null
    }
    const normalized = value.trim()
    return normalized || null
  }

  private normalizeStringList (values: string[]) {
    return values.map(value => value.trim()).filter(Boolean)
  }

  private parseDateOnly (value: string, fieldName: string): BusinessDate {
    if (!DATE_PATTERN.test(value)) {
      throw new BadRequestException(`${fieldName} must be in YYYY-MM-DD format.`)
    }
    const [year, month, day] = value.split('-').map(part => Number(part))
    const date = new Date(Date.UTC(year, month - 1, day))
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new BadRequestException(`${fieldName} must be a valid calendar date.`)
    }
    return {
      value,
      year,
      month,
      day,
      epochDay: Math.floor(Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY)
    }
  }

  private getBusinessDate (date = new Date(), timezone = BUSINESS_TIMEZONE): BusinessDate {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
    const parts = formatter.formatToParts(date)
    const year = Number(parts.find(part => part.type === 'year')?.value)
    const month = Number(parts.find(part => part.type === 'month')?.value)
    const day = Number(parts.find(part => part.type === 'day')?.value)
    return this.parseDateOnly(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, 'businessDate')
  }

  private toUtcDate (date: BusinessDate) {
    return new Date(Date.UTC(date.year, date.month - 1, date.day))
  }

  private formatDateOnly (date: Date) {
    return date.toISOString().slice(0, 10)
  }

  private addDays (date: BusinessDate, days: number): BusinessDate {
    const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days))
    return this.parseDateOnly(shifted.toISOString().slice(0, 10), 'date')
  }

  private calculateInclusiveDays (start: BusinessDate, end: BusinessDate) {
    return Math.max(end.epochDay - start.epochDay + 1, 1)
  }

  private toDecimal (value: number) {
    return new Prisma.Decimal(this.round(value, 2))
  }

  private round (value: number, places: number) {
    const factor = 10 ** places
    return Math.round(value * factor) / factor
  }

  private clamp (value: number, minimum: number, maximum: number) {
    return Math.max(minimum, Math.min(value, maximum))
  }

  private average (values: number[]) {
    return values.reduce((total, value) => total + value, 0) / values.length
  }

  private weightedAverage (values: number[]) {
    if (!values.length) {
      return 0
    }
    const weightedTotal = values.reduce((total, value, index) => total + value * (index + 1), 0)
    const weightTotal = values.reduce((total, _value, index) => total + index + 1, 0)
    return Math.round(weightedTotal / weightTotal)
  }

  private standardDeviation (values: number[]) {
    const average = this.average(values)
    return Math.sqrt(this.average(values.map(value => (value - average) ** 2)))
  }

  private filterCycleOutliers (values: number[]) {
    if (values.length < 3) {
      return values
    }
    const sorted = [...values].sort((left, right) => left - right)
    const median = sorted[Math.floor(sorted.length / 2)]
    const tolerance = Math.max(4, Math.round(median * 0.2))
    const filtered = values.filter(value => Math.abs(value - median) <= tolerance)
    return filtered.length ? filtered : values.slice(-3)
  }

  private topCounts (counter: Map<string, number>) {
    return [...counter.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name))
      .slice(0, 8)
  }
}
