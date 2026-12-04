import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator'
import {
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCycleMode,
  HealthCyclePainLevel,
  HealthCyclePeriodSource
} from '@prisma/client'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^\d{2}:\d{2}$/

export class DateQueryDto {
  @ApiPropertyOptional({ example: '2026-07-09' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  date?: string
}

export class LogDateQueryDto {
  @ApiPropertyOptional({ example: '2026-07-09' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  logDate?: string
}

export class HealthCycleCalendarQueryDto {
  @ApiProperty({ example: '2026-07-01' })
  @IsString()
  @Matches(DATE_PATTERN)
  startDate: string

  @ApiProperty({ example: '2026-08-11' })
  @IsString()
  @Matches(DATE_PATTERN)
  endDate: string

  @ApiPropertyOptional({ example: '2026-07-09' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  selectedDate?: string
}

export class ForecastQueryDto {
  @ApiPropertyOptional({ example: '2026-07-01' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  startDate?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 120 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  cycleDays?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  periodDays?: number
}

export class ReminderQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 120, default: 45 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  days?: number
}

export class QuietHoursDto {
  @ApiProperty({ example: '22:00' })
  @IsString()
  @Matches(TIME_PATTERN)
  start: string

  @ApiProperty({ example: '08:00' })
  @IsString()
  @Matches(TIME_PATTERN)
  end: string
}

export class HealthCycleRemindersDto {
  @ApiProperty()
  periodStartEnabled: boolean

  @ApiProperty()
  periodStartOffsetDays: number

  @ApiProperty()
  ovulationEnabled: boolean

  @ApiProperty()
  ovulationOffsetDays: number

  @ApiProperty()
  fertileWindowEnabled: boolean

  @ApiProperty()
  delayedEnabled: boolean

  @ApiProperty()
  dailySummaryEnabled: boolean

  @ApiProperty({ type: QuietHoursDto })
  quietHours: QuietHoursDto
}

export class UpdateHealthCycleRemindersDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  periodStartEnabled?: boolean

  @ApiPropertyOptional({ minimum: 0, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(30)
  periodStartOffsetDays?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  ovulationEnabled?: boolean

  @ApiPropertyOptional({ minimum: 0, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(30)
  ovulationOffsetDays?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  fertileWindowEnabled?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  delayedEnabled?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  dailySummaryEnabled?: boolean

  @ApiPropertyOptional({ type: QuietHoursDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => QuietHoursDto)
  quietHours?: QuietHoursDto
}

export class HealthCycleSettingsResponseDto {
  @ApiProperty({ enum: HealthCycleMode })
  mode: HealthCycleMode

  @ApiProperty({ example: 'Asia/Shanghai' })
  timezone: string

  @ApiProperty()
  averageCycleDays: number

  @ApiProperty()
  averagePeriodDays: number

  @ApiProperty()
  smartPredictionEnabled: boolean

  @ApiProperty()
  autoFillEnabled: boolean

  @ApiProperty({ type: HealthCycleRemindersDto })
  reminders: HealthCycleRemindersDto
}

export class UpdateHealthCycleSettingsDto {
  @ApiPropertyOptional({ enum: HealthCycleMode })
  @IsOptional()
  @IsEnum(HealthCycleMode)
  mode?: HealthCycleMode

  @ApiPropertyOptional({ example: 'Asia/Shanghai', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 120 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  averageCycleDays?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  averagePeriodDays?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  smartPredictionEnabled?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoFillEnabled?: boolean

  @ApiPropertyOptional({ type: UpdateHealthCycleRemindersDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateHealthCycleRemindersDto)
  reminders?: UpdateHealthCycleRemindersDto
}

export class HealthCycleDailyLogResponseDto {
  @ApiProperty({ example: '2026-07-09' })
  logDate: string

  @ApiProperty({ enum: HealthCycleFlowLevel, nullable: true })
  flowLevel: HealthCycleFlowLevel | null

  @ApiProperty({ enum: HealthCycleFlowColor, nullable: true })
  flowColor: HealthCycleFlowColor | null

  @ApiProperty({ enum: HealthCyclePainLevel, nullable: true })
  painLevel: HealthCyclePainLevel | null

  @ApiProperty({ nullable: true })
  mood: string | null

  @ApiProperty()
  symptoms: string[]

  @ApiProperty({ nullable: true })
  dischargeType: string | null

  @ApiProperty({ nullable: true })
  sexualActivity: boolean | null

  @ApiProperty({ nullable: true })
  bbt: number | null

  @ApiProperty({ nullable: true })
  weight: number | null

  @ApiProperty({ nullable: true })
  note: string | null

  @ApiPropertyOptional()
  createdAt?: string

  @ApiProperty()
  updatedAt: string
}

export class UpsertHealthCycleDailyLogDto {
  @ApiPropertyOptional({ enum: HealthCycleFlowLevel })
  @IsOptional()
  @IsEnum(HealthCycleFlowLevel)
  flowLevel?: HealthCycleFlowLevel

  @ApiPropertyOptional({ enum: HealthCycleFlowColor })
  @IsOptional()
  @IsEnum(HealthCycleFlowColor)
  flowColor?: HealthCycleFlowColor

  @ApiPropertyOptional({ enum: HealthCyclePainLevel })
  @IsOptional()
  @IsEnum(HealthCyclePainLevel)
  painLevel?: HealthCyclePainLevel

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  mood?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  symptoms?: string[]

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  dischargeType?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sexualActivity?: boolean

  @ApiPropertyOptional({ minimum: 30, maximum: 45 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(30)
  @Max(45)
  bbt?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(999)
  weight?: number

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}

export class QuickHealthCycleDailyLogDto {
  @ApiPropertyOptional({ example: '2026-07-09' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  logDate?: string

  @ApiPropertyOptional({ enum: HealthCycleFlowLevel })
  @IsOptional()
  @IsEnum(HealthCycleFlowLevel)
  flowLevel?: HealthCycleFlowLevel

  @ApiPropertyOptional({ enum: HealthCycleFlowColor })
  @IsOptional()
  @IsEnum(HealthCycleFlowColor)
  flowColor?: HealthCycleFlowColor

  @ApiPropertyOptional({ enum: HealthCyclePainLevel })
  @IsOptional()
  @IsEnum(HealthCyclePainLevel)
  painLevel?: HealthCyclePainLevel

  @ApiPropertyOptional({ maxLength: 40 })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  mood?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  symptoms?: string[]

  @ApiPropertyOptional({ minimum: 1, maximum: 999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(999)
  weight?: number

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}

export class DailyLogOptionsResponseDto {
  @ApiProperty({ enum: HealthCycleFlowLevel, isArray: true })
  flowLevels: HealthCycleFlowLevel[]

  @ApiProperty({ enum: HealthCycleFlowColor, isArray: true })
  flowColors: HealthCycleFlowColor[]

  @ApiProperty({ enum: HealthCyclePainLevel, isArray: true })
  painLevels: HealthCyclePainLevel[]

  @ApiProperty()
  moods: string[]

  @ApiProperty()
  symptoms: string[]

  @ApiProperty()
  dischargeTypes: string[]

  @ApiProperty()
  weightUnit: string
}

export class WeightPointDto {
  @ApiProperty({ nullable: true })
  date: string | null

  @ApiProperty({ nullable: true })
  weight: number | null
}

export class WeightChangeDto {
  @ApiProperty({ nullable: true })
  value: number | null

  @ApiProperty()
  direction: 'up' | 'down' | 'same' | 'unknown'
}

export class WeightSummaryResponseDto {
  @ApiProperty({ example: '2026-07-09' })
  logDate: string

  @ApiProperty()
  unit: string

  @ApiProperty({ type: WeightPointDto })
  current: WeightPointDto

  @ApiProperty({ type: WeightPointDto })
  previous: WeightPointDto

  @ApiProperty({ type: WeightChangeDto })
  change: WeightChangeDto

  @ApiProperty()
  hasCurrentWeight: boolean
}

export class HealthCyclePeriodResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty({ example: '2026-07-01' })
  startDate: string

  @ApiProperty({ nullable: true, example: '2026-07-05' })
  endDate: string | null

  @ApiProperty()
  cycleDays: number

  @ApiProperty()
  periodDays: number

  @ApiProperty({ nullable: true })
  note: string | null

  @ApiProperty({ enum: HealthCyclePeriodSource })
  source: HealthCyclePeriodSource

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class CreateHealthCyclePeriodDto {
  @ApiProperty({ example: '2026-07-01' })
  @IsString()
  @Matches(DATE_PATTERN)
  startDate: string

  @ApiPropertyOptional({ example: '2026-07-05' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  endDate?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 120 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  cycleDays?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  periodDays?: number

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string

  @ApiPropertyOptional({ enum: HealthCyclePeriodSource })
  @IsOptional()
  @IsEnum(HealthCyclePeriodSource)
  source?: HealthCyclePeriodSource
}

export class UpdateHealthCyclePeriodDto {
  @ApiPropertyOptional({ example: '2026-07-01' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  startDate?: string

  @ApiPropertyOptional({ example: '2026-07-05' })
  @IsOptional()
  @IsString()
  @Matches(DATE_PATTERN)
  endDate?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 120 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  cycleDays?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  periodDays?: number

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string

  @ApiPropertyOptional({ enum: HealthCyclePeriodSource })
  @IsOptional()
  @IsEnum(HealthCyclePeriodSource)
  source?: HealthCyclePeriodSource
}

export class DeletePeriodResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  deleted: boolean
}

export class FertileWindowDto {
  @ApiProperty()
  startDate: string

  @ApiProperty()
  endDate: string
}

export class HealthCycleForecastResponseDto {
  @ApiProperty()
  source: string

  @ApiProperty({ nullable: true })
  nextPeriodStart: string | null

  @ApiProperty({ nullable: true })
  nextPeriodEnd: string | null

  @ApiProperty({ nullable: true })
  ovulationDate: string | null

  @ApiProperty({ type: FertileWindowDto, nullable: true })
  fertileWindow: FertileWindowDto | null

  @ApiProperty()
  confidence: number

  @ApiProperty()
  confidenceLevel: 'low' | 'medium' | 'high'

  @ApiProperty()
  isIrregular: boolean

  @ApiProperty()
  message: string
}

export class ReminderItemDto {
  @ApiProperty()
  date: string

  @ApiProperty()
  type: string

  @ApiProperty()
  title: string

  @ApiProperty()
  message: string
}

export class UpcomingRemindersResponseDto {
  @ApiProperty()
  count: number

  @ApiProperty({ type: [ReminderItemDto] })
  items: ReminderItemDto[]
}

export type HealthCycleDateActionType =
  'create_period_start' |
  'insert_period_start' |
  'update_next_period_start' |
  'update_period_end' |
  'update_previous_period_end' |
  'close_open_period' |
  'delete_period' |
  'none'

export class HealthCycleDateActionDto {
  @ApiProperty({
    enum: [
      'create_period_start',
      'insert_period_start',
      'update_next_period_start',
      'update_period_end',
      'update_previous_period_end',
      'close_open_period',
      'delete_period',
      'none'
    ]
  })
  type: HealthCycleDateActionType

  @ApiProperty()
  label: string

  @ApiProperty({ nullable: true })
  targetPeriodId: string | null

  @ApiProperty({ nullable: true })
  disabledReason: string | null

  @ApiProperty({ nullable: true })
  confirmMessage: string | null
}

export type HealthCyclePhaseKey =
  'menstrual' |
  'follicular' |
  'fertile_window' |
  'ovulation' |
  'luteal' |
  'premenstrual' |
  'predicted_period' |
  'delayed'

export class HealthCyclePhaseDto {
  @ApiProperty({
    enum: [
      'menstrual',
      'follicular',
      'fertile_window',
      'ovulation',
      'luteal',
      'premenstrual',
      'predicted_period',
      'delayed'
    ]
  })
  key: HealthCyclePhaseKey

  @ApiProperty()
  label: string

  @ApiProperty({ nullable: true })
  cycleDay: number | null

  @ApiProperty()
  description: string

  @ApiProperty({ nullable: true })
  startDate: string | null

  @ApiProperty({ nullable: true })
  endDate: string | null
}

export class HealthCycleCalendarDayDto {
  @ApiProperty({ example: '2026-07-09' })
  date: string

  @ApiProperty()
  inCurrentMonth: boolean

  @ApiProperty({ enum: ['period', 'predicted_period', 'fertile_window', 'ovulation', 'ordinary_reference'] })
  phase: 'period' | 'predicted_period' | 'fertile_window' | 'ovulation' | 'ordinary_reference'

  @ApiProperty({ type: HealthCyclePhaseDto, nullable: true })
  cyclePhase: HealthCyclePhaseDto | null

  @ApiProperty()
  isToday: boolean

  @ApiProperty()
  isSelectedDefault: boolean

  @ApiProperty()
  hasDailyLog: boolean

  @ApiProperty({ nullable: true })
  periodId: string | null

  @ApiProperty({ type: HealthCycleDailyLogResponseDto, nullable: true })
  dailyLog: HealthCycleDailyLogResponseDto | null

  @ApiProperty({ type: HealthCycleDateActionDto })
  primaryAction: HealthCycleDateActionDto
}

export class HealthCycleCalendarLegendItemDto {
  @ApiProperty()
  key: string

  @ApiProperty()
  label: string

  @ApiProperty()
  colorToken: string
}

export type HealthCycleCalendarSummaryStatusKey = HealthCyclePhaseKey | 'empty'

export class HealthCycleCalendarSummaryDto {
  @ApiProperty({
    enum: [
      'menstrual',
      'follicular',
      'fertile_window',
      'ovulation',
      'luteal',
      'premenstrual',
      'predicted_period',
      'delayed',
      'empty'
    ]
  })
  statusKey: HealthCycleCalendarSummaryStatusKey

  @ApiProperty()
  headline: string

  @ApiProperty()
  subtext: string

  @ApiProperty({ nullable: true })
  nextPeriodStart: string | null

  @ApiProperty({ nullable: true })
  daysUntilNextPeriod: number | null

  @ApiProperty({ nullable: true })
  delayedDays: number | null

  @ApiProperty({ nullable: true })
  currentPeriodDay: number | null

  @ApiProperty()
  averageCycleDays: number

  @ApiProperty()
  averagePeriodDays: number
}

export class HealthCycleCalendarResponseDto {
  @ApiProperty()
  startDate: string

  @ApiProperty()
  endDate: string

  @ApiProperty()
  today: string

  @ApiProperty()
  selectedDateDefault: string

  @ApiProperty({ nullable: true })
  currentOpenPeriodId: string | null

  @ApiProperty({ type: HealthCycleCalendarSummaryDto })
  summary: HealthCycleCalendarSummaryDto

  @ApiProperty({ type: [HealthCycleCalendarDayDto] })
  days: HealthCycleCalendarDayDto[]

  @ApiProperty({ type: [HealthCycleCalendarLegendItemDto] })
  legend: HealthCycleCalendarLegendItemDto[]
}

export class HealthCyclePeriodEventDto {
  @ApiProperty({ example: '2026-07-09' })
  @IsString()
  @Matches(DATE_PATTERN)
  date: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetPeriodId?: string
}

export class HealthCyclePeriodEventResponseDto {
  @ApiProperty({ type: HealthCycleDateActionDto })
  action: HealthCycleDateActionDto

  @ApiProperty({ type: HealthCyclePeriodResponseDto })
  period: HealthCyclePeriodResponseDto

  @ApiProperty({ type: [HealthCyclePeriodResponseDto] })
  affectedPeriods: HealthCyclePeriodResponseDto[]
}

export class HealthCycleTrendsResponseDto {
  @ApiProperty()
  symptomFrequency: Array<{ symptom: string; count: number }>

  @ApiProperty()
  moodDistribution: Array<{ mood: string; count: number }>

  @ApiProperty()
  painTrend: Record<string, number | null>

  @ApiProperty()
  cycleTrend: Record<string, number | boolean | string | null>

  @ApiProperty()
  loggingSummary: Record<string, number | string | null>

  @ApiProperty({ type: [HealthCyclePeriodResponseDto] })
  recentPeriods: HealthCyclePeriodResponseDto[]
}

export class DailyBriefingRecordingDto {
  @ApiProperty()
  todayRecorded: boolean

  @ApiProperty()
  quickLogEndpoint: string

  @ApiProperty()
  fullLogEndpoint: string

  @ApiProperty()
  quickLogTemplate: {
    logDate: string
    flowLevel: HealthCycleFlowLevel | null
    flowColor: HealthCycleFlowColor | null
    painLevel: HealthCyclePainLevel | null
    mood: string | null
    symptoms: string[]
    weight: number | null
    note: string | null
  }
}

export class DailyBriefingResponseDto {
  @ApiProperty()
  date: string

  @ApiProperty()
  headline: string

  @ApiProperty()
  summary: Record<string, unknown>

  @ApiProperty({ nullable: true, type: ReminderItemDto })
  primaryReminder: ReminderItemDto | null

  @ApiProperty({ type: DailyBriefingRecordingDto })
  recording: DailyBriefingRecordingDto

  @ApiProperty()
  reminders: { today: ReminderItemDto[]; upcoming: ReminderItemDto[] }

  @ApiProperty()
  trends: HealthCycleTrendsResponseDto

  @ApiProperty()
  weightSummary: WeightSummaryResponseDto
}
