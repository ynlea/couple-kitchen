import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import {
  HealthCycleDailyLog,
  HealthCycleFlowLevel,
  HealthCyclePeriod,
  HealthCyclePeriodSource,
  HealthCycleSettings,
  Prisma
} from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  CreateHealthCyclePeriodDto,
  DailyBriefingResponseDto,
  DailyLogOptionsResponseDto,
  DeletePeriodResponseDto,
  ForecastQueryDto,
  HealthCycleDailyLogResponseDto,
  HealthCycleForecastResponseDto,
  HealthCyclePeriodResponseDto,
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
const ALGORITHM_VERSION = 'internal-v1'
const FLOW_LEVEL_OPTIONS = [
  HealthCycleFlowLevel.none,
  HealthCycleFlowLevel.spotting,
  HealthCycleFlowLevel.light,
  HealthCycleFlowLevel.medium,
  HealthCycleFlowLevel.heavy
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
  painLevel?: number | null
  mood?: string | null
  symptoms?: string[]
  dischargeType?: string | null
  sexualActivity?: boolean | null
  bbt?: Prisma.Decimal | null
  weight?: Prisma.Decimal | null
  note?: string | null
}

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
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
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
    if (dto.reminders !== undefined) {
      data.reminders = this.mergeReminderSettings(existing.reminders, dto.reminders) as unknown as Prisma.InputJsonValue
    }

    const updated = await this.prisma.healthCycleSettings.update({
      where: { householdId: membership.householdId },
      data
    })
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
      moods: MOOD_OPTIONS,
      symptoms: SYMPTOM_OPTIONS,
      dischargeTypes: DISCHARGE_OPTIONS,
      painLevel: {
        min: 0,
        max: 10
      },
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
    return this.toPeriodResponse(period)
  }

  async deletePeriod (userId: string, periodId: string): Promise<DeletePeriodResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    await this.getScopedPeriodOrThrow(membership.householdId, periodId)
    await this.prisma.healthCyclePeriod.delete({
      where: { id: periodId }
    })
    return {
      id: periodId,
      deleted: true
    }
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
    return this.getTrendsForHousehold(membership.householdId, userId)
  }

  async getDailyBriefing (
    userId: string,
    dateInput?: string
  ): Promise<DailyBriefingResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const settings = await this.getOrCreateSettings(membership.householdId, userId)
    const today = this.parseDateOnly(dateInput ?? this.getBusinessDate(undefined, settings.timezone).value, 'date')
    const periods = await this.findPeriods(membership.householdId)
    const forecast = this.buildHouseholdForecast(settings, periods)
    const todayLog = await this.prisma.healthCycleDailyLog.findUnique({
      where: {
        householdId_logDate: {
          householdId: membership.householdId,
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
    const trends = await this.getTrendsForHousehold(membership.householdId, userId, today)
    const weightSummary = await this.getWeightSummaryForHousehold(membership.householdId, today)
    const primaryReminder = this.selectPrimaryReminder(remindersToday)
    const cycleDay = forecast ? Math.max(today.epochDay - this.parseDateOnly(forecast.currentPeriodStart, 'startDate').epochDay + 1, 1) : null

    return {
      date: today.value,
      headline: this.buildHeadline(primaryReminder, forecast, todayLog, weightSummary),
      summary: {
        mode: settings.mode,
        cycleDay,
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
        reminders: DEFAULT_REMINDERS as unknown as Prisma.InputJsonValue,
        lastUpdatedByUserId: userId
      }
    })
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
    userId: string,
    today = this.getBusinessDate()
  ): Promise<HealthCycleTrendsResponseDto> {
    const settings = await this.getOrCreateSettings(householdId, userId)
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
    const stats = this.calculateStats(periods, settings)
    const symptomCounter = new Map<string, number>()
    const moodCounter = new Map<string, number>()
    const painValues: number[] = []
    const recentPainValues: number[] = []

    for (const log of logs) {
      for (const symptom of log.symptoms) {
        symptomCounter.set(symptom, (symptomCounter.get(symptom) ?? 0) + 1)
      }
      if (log.mood) {
        moodCounter.set(log.mood, (moodCounter.get(log.mood) ?? 0) + 1)
      }
      if (log.painLevel !== null) {
        painValues.push(log.painLevel)
        if (today.epochDay - this.parseDateOnly(this.formatDateOnly(log.logDate), 'logDate').epochDay <= 30) {
          recentPainValues.push(log.painLevel)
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
        average: painValues.length ? this.round(this.average(painValues), 2) : null,
        max: painValues.length ? Math.max(...painValues) : null,
        recentAverage: recentPainValues.length ? this.round(this.average(recentPainValues), 2) : null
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
      }
    }
  }

  private buildHouseholdForecast (
    settings: HealthCycleSettings,
    periods: HealthCyclePeriod[]
  ): ForecastSnapshot | null {
    if (!periods.length) {
      return null
    }
    const stats = this.calculateStats(periods, settings)
    const latest = periods[0]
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
    const periodEnd = this.addDays(start, periodDays - 1)
    const nextPeriodStart = this.addDays(start, cycleDays)
    const nextPeriodEnd = this.addDays(nextPeriodStart, periodDays - 1)
    const ovulation = this.addDays(nextPeriodStart, -14)
    const fertileStart = this.addDays(ovulation, -5)
    const fertileEnd = this.addDays(ovulation, 1)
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
      ? '近期周期波动偏大，排卵日和安全期只适合做参考。'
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
      reminders: this.normalizeReminderSettings(settings.reminders)
    }
  }

  private toDailyLogResponse (log: HealthCycleDailyLog): HealthCycleDailyLogResponseDto {
    return {
      logDate: this.formatDateOnly(log.logDate),
      flowLevel: log.flowLevel,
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
