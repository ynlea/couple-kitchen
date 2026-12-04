import { apiRequest } from './http'

export type HealthCycleMode = 'period' | 'trying' | 'pregnancy' | 'parenting'
export type HealthCycleFlowLevel = 'very_light' | 'light' | 'medium' | 'heavy' | 'very_heavy'
export type HealthCycleFlowColor = 'light_red' | 'bright_red' | 'dark_red' | 'brown' | 'black'
export type HealthCyclePainLevel = 'none' | 'mild' | 'moderate' | 'severe' | 'extreme'
export type HealthCyclePeriodSource = 'manual' | 'imported' | 'predicted'
export type ConfidenceLevel = 'low' | 'medium' | 'high'
export type HealthCycleCalendarPhase = 'period' | 'predicted_period' | 'fertile_window' | 'ovulation' | 'ordinary_reference'
export type HealthCyclePhaseKey = 'menstrual' | 'follicular' | 'fertile_window' | 'ovulation' | 'luteal' | 'premenstrual' | 'predicted_period' | 'delayed'
export type HealthCycleDateActionType =
  'create_period_start' |
  'insert_period_start' |
  'update_next_period_start' |
  'update_period_end' |
  'update_previous_period_end' |
  'close_open_period' |
  'delete_period' |
  'none'

export type HealthCycleCalendarSummaryStatusKey = HealthCyclePhaseKey | 'empty'

// 经期开始/补录/提前事件统一走 period-events/start 接口。
export const PERIOD_START_ACTION_TYPES: HealthCycleDateActionType[] = [
  'create_period_start',
  'insert_period_start',
  'update_next_period_start'
]

// 经期结束/提前结束/延长结束事件统一走 period-events/end 接口。
export const PERIOD_END_ACTION_TYPES: HealthCycleDateActionType[] = [
  'update_period_end',
  'update_previous_period_end',
  'close_open_period'
]

export interface HealthCycleReminders {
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

export interface HealthCycleSettingsResponse {
  mode: HealthCycleMode
  timezone: string
  averageCycleDays: number
  averagePeriodDays: number
  smartPredictionEnabled: boolean
  autoFillEnabled: boolean
  reminders: HealthCycleReminders
}

export interface UpdateHealthCycleSettingsRequest {
  mode?: HealthCycleMode
  timezone?: string
  averageCycleDays?: number
  averagePeriodDays?: number
  smartPredictionEnabled?: boolean
  autoFillEnabled?: boolean
  reminders?: Partial<HealthCycleReminders> & {
    quietHours?: Partial<HealthCycleReminders['quietHours']>
  }
}

export interface HealthCycleDailyLogResponse {
  logDate: string
  flowLevel: HealthCycleFlowLevel | null
  flowColor: HealthCycleFlowColor | null
  painLevel: HealthCyclePainLevel | null
  mood: string | null
  symptoms: string[]
  dischargeType: string | null
  sexualActivity: boolean | null
  bbt: number | null
  weight: number | null
  note: string | null
  createdAt?: string
  updatedAt: string
}

export interface UpsertHealthCycleDailyLogRequest {
  flowLevel?: HealthCycleFlowLevel
  flowColor?: HealthCycleFlowColor
  painLevel?: HealthCyclePainLevel
  mood?: string
  symptoms?: string[]
  dischargeType?: string
  sexualActivity?: boolean
  bbt?: number
  weight?: number
  note?: string
}

export interface DailyLogOptionsResponse {
  flowLevels: HealthCycleFlowLevel[]
  flowColors: HealthCycleFlowColor[]
  painLevels: HealthCyclePainLevel[]
  moods: string[]
  symptoms: string[]
  dischargeTypes: string[]
  weightUnit: string
}

export interface HealthCyclePeriodResponse {
  id: string
  startDate: string
  endDate: string | null
  cycleDays: number
  periodDays: number
  note: string | null
  source: HealthCyclePeriodSource
  createdAt: string
  updatedAt: string
}

export interface HealthCycleDateAction {
  type: HealthCycleDateActionType
  label: string
  targetPeriodId: string | null
  disabledReason: string | null
  confirmMessage?: string | null
}

export interface HealthCycleCalendarSummary {
  statusKey: HealthCycleCalendarSummaryStatusKey
  headline: string
  subtext: string
  nextPeriodStart: string | null
  daysUntilNextPeriod: number | null
  delayedDays: number | null
  currentPeriodDay: number | null
  averageCycleDays: number
  averagePeriodDays: number
}

export interface HealthCycleCalendarDay {
  date: string
  inCurrentMonth: boolean
  phase: HealthCycleCalendarPhase
  cyclePhase: HealthCyclePhase | null
  isToday: boolean
  isSelectedDefault: boolean
  hasDailyLog: boolean
  periodId: string | null
  dailyLog: HealthCycleDailyLogResponse | null
  primaryAction: HealthCycleDateAction
}

export interface HealthCyclePhase {
  key: HealthCyclePhaseKey
  label: string
  cycleDay: number | null
  description: string
  startDate: string | null
  endDate: string | null
}

export interface HealthCycleCalendarLegendItem {
  key: HealthCycleCalendarPhase
  label: string
  colorToken: string
}

export interface HealthCycleCalendarResponse {
  startDate: string
  endDate: string
  today: string
  selectedDateDefault: string
  currentOpenPeriodId: string | null
  summary?: HealthCycleCalendarSummary
  days: HealthCycleCalendarDay[]
  legend: HealthCycleCalendarLegendItem[]
}

export interface DeleteHealthCyclePeriodResponse {
  id: string
  deleted: boolean
}

export interface HealthCycleCalendarQuery {
  startDate: string
  endDate: string
  selectedDate?: string
}

export interface HealthCyclePeriodEventRequest {
  date: string
  targetPeriodId?: string
}

export interface HealthCyclePeriodEventResponse {
  action: HealthCycleDateAction
  period: HealthCyclePeriodResponse
  affectedPeriods: HealthCyclePeriodResponse[]
}

export interface HealthCycleTrendsResponse {
  symptomFrequency: Array<{ symptom: string; count: number }>
  moodDistribution: Array<{ mood: string; count: number }>
  painTrend: {
    loggedDays?: number
    recentLoggedDays?: number
    none?: number
    mild?: number
    moderate?: number
    severe?: number
    extreme?: number
  }
  cycleTrend: {
    averageCycleDays?: number
    averagePeriodDays?: number
    isIrregular?: boolean
    confidence?: number
    confidenceLevel?: ConfidenceLevel
  }
  loggingSummary: {
    last30Days?: number
    totalLogDays?: number
    lastLoggedAt?: string | null
  }
  recentPeriods?: HealthCyclePeriodResponse[]
}

export function getCalendar (token: string, query: HealthCycleCalendarQuery) {
  const params = new URLSearchParams()
  params.set('startDate', query.startDate)
  params.set('endDate', query.endDate)
  if (query.selectedDate) params.set('selectedDate', query.selectedDate)
  return apiRequest<HealthCycleCalendarResponse>({
    path: `/health-cycle/calendar?${params.toString()}`,
    token
  })
}

export function startPeriodEvent (token: string, data: HealthCyclePeriodEventRequest) {
  return apiRequest<HealthCyclePeriodEventResponse>({
    path: '/health-cycle/period-events/start',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function endPeriodEvent (token: string, data: HealthCyclePeriodEventRequest) {
  return apiRequest<HealthCyclePeriodEventResponse>({
    path: '/health-cycle/period-events/end',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function deletePeriodEvent (token: string, periodId: string) {
  return apiRequest<DeleteHealthCyclePeriodResponse>({
    path: `/health-cycle/period-events/${encodeURIComponent(periodId)}`,
    method: 'DELETE',
    token
  })
}

export function getDailyLogOptions (token: string) {
  return apiRequest<DailyLogOptionsResponse>({
    path: '/health-cycle/daily-logs/options',
    token
  })
}

export function getDailyLog (token: string, logDate: string) {
  return apiRequest<HealthCycleDailyLogResponse | null>({
    path: `/health-cycle/daily-logs/${encodeURIComponent(logDate)}`,
    token
  })
}

export function saveDailyLog (token: string, logDate: string, data: UpsertHealthCycleDailyLogRequest) {
  return apiRequest<HealthCycleDailyLogResponse>({
    path: `/health-cycle/daily-logs/${encodeURIComponent(logDate)}`,
    method: 'PUT',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function getTrends (token: string) {
  return apiRequest<HealthCycleTrendsResponse>({
    path: '/health-cycle/insights/trends',
    token
  })
}

export function getSettings (token: string) {
  return apiRequest<HealthCycleSettingsResponse>({
    path: '/health-cycle/settings',
    token
  })
}

export function updateSettings (token: string, data: UpdateHealthCycleSettingsRequest) {
  return apiRequest<HealthCycleSettingsResponse>({
    path: '/health-cycle/settings',
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}
