import { apiRequest } from './http'

export type HealthCycleMode = 'period' | 'trying' | 'pregnancy' | 'parenting'
export type HealthCycleFlowLevel = 'none' | 'spotting' | 'light' | 'medium' | 'heavy'
export type HealthCyclePeriodSource = 'manual' | 'imported' | 'predicted'
export type ConfidenceLevel = 'low' | 'medium' | 'high'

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
  reminders: HealthCycleReminders
}

export interface UpdateHealthCycleSettingsRequest {
  mode?: HealthCycleMode
  timezone?: string
  averageCycleDays?: number
  averagePeriodDays?: number
  smartPredictionEnabled?: boolean
  reminders?: Partial<HealthCycleReminders> & {
    quietHours?: Partial<HealthCycleReminders['quietHours']>
  }
}

export interface HealthCycleDailyLogResponse {
  logDate: string
  flowLevel: HealthCycleFlowLevel | null
  painLevel: number | null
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

export interface QuickHealthCycleDailyLogRequest {
  logDate?: string
  flowLevel?: HealthCycleFlowLevel
  painLevel?: number
  mood?: string
  symptoms?: string[]
  weight?: number
  note?: string
}

export interface UpsertHealthCycleDailyLogRequest extends Omit<QuickHealthCycleDailyLogRequest, 'logDate'> {
  dischargeType?: string
  sexualActivity?: boolean
  bbt?: number
}

export interface DailyLogOptionsResponse {
  flowLevels: HealthCycleFlowLevel[]
  moods: string[]
  symptoms: string[]
  dischargeTypes: string[]
  painLevel: {
    min: number
    max: number
  }
  weightUnit: string
}

export interface WeightPoint {
  date: string | null
  weight: number | null
}

export interface WeightSummaryResponse {
  logDate: string
  unit: string
  current: WeightPoint
  previous: WeightPoint
  change: {
    value: number | null
    direction: 'up' | 'down' | 'same' | 'unknown'
  }
  hasCurrentWeight: boolean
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

export interface CreateHealthCyclePeriodRequest {
  startDate: string
  endDate?: string
  cycleDays?: number
  periodDays?: number
  note?: string
  source?: HealthCyclePeriodSource
}

export type UpdateHealthCyclePeriodRequest = Partial<CreateHealthCyclePeriodRequest>

export interface DeletePeriodResponse {
  id: string
  deleted: boolean
}

export interface HealthCycleForecastResponse {
  source: string
  nextPeriodStart: string | null
  nextPeriodEnd: string | null
  ovulationDate: string | null
  fertileWindow: {
    startDate: string
    endDate: string
  } | null
  confidence: number
  confidenceLevel: ConfidenceLevel
  isIrregular: boolean
  message: string
}

export interface ReminderItem {
  date: string
  type: string
  title: string
  message: string
}

export interface UpcomingRemindersResponse {
  count: number
  items: ReminderItem[]
}

export interface HealthCycleTrendsResponse {
  symptomFrequency: Array<{ symptom: string; count: number }>
  moodDistribution: Array<{ mood: string; count: number }>
  painTrend: {
    average?: number | null
    max?: number | null
    recentAverage?: number | null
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
}

export interface DailyBriefingResponse {
  date: string
  headline: string
  summary: {
    mode: HealthCycleMode
    cycleDay: number | null
    todayLog: HealthCycleDailyLogResponse | null
    nextPeriodStart: string | null
    ovulationDate: string | null
    confidence: number
    confidenceLevel: ConfidenceLevel
    isIrregular: boolean
  }
  primaryReminder: ReminderItem | null
  recording: {
    todayRecorded: boolean
    quickLogEndpoint: string
    fullLogEndpoint: string
    quickLogTemplate: {
      logDate: string
      flowLevel: HealthCycleFlowLevel | null
      painLevel: number | null
      mood: string | null
      symptoms: string[]
      weight: number | null
      note: string | null
    }
  }
  reminders: {
    today: ReminderItem[]
    upcoming: ReminderItem[]
  }
  trends: HealthCycleTrendsResponse
  weightSummary: WeightSummaryResponse
}

export function getDailyBriefing (token: string, date?: string) {
  const query = date ? `?date=${encodeURIComponent(date)}` : ''
  return apiRequest<DailyBriefingResponse>({
    path: `/health-cycle/daily-briefing${query}`,
    token
  })
}

export function quickUpsertDailyLog (token: string, data: QuickHealthCycleDailyLogRequest) {
  return apiRequest<HealthCycleDailyLogResponse>({
    path: '/health-cycle/daily-logs/quick',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function getDailyLogOptions (token: string) {
  return apiRequest<DailyLogOptionsResponse>({
    path: '/health-cycle/daily-logs/options',
    token
  })
}

export function getWeightSummary (token: string, logDate?: string) {
  const query = logDate ? `?logDate=${encodeURIComponent(logDate)}` : ''
  return apiRequest<WeightSummaryResponse>({
    path: `/health-cycle/daily-logs/weight/summary${query}`,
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

export function listPeriods (token: string) {
  return apiRequest<HealthCyclePeriodResponse[]>({
    path: '/health-cycle/periods',
    token
  })
}

export function createPeriod (token: string, data: CreateHealthCyclePeriodRequest) {
  return apiRequest<HealthCyclePeriodResponse>({
    path: '/health-cycle/periods',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function updatePeriod (token: string, periodId: string, data: UpdateHealthCyclePeriodRequest) {
  return apiRequest<HealthCyclePeriodResponse>({
    path: `/health-cycle/periods/${encodeURIComponent(periodId)}`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function deletePeriod (token: string, periodId: string) {
  return apiRequest<DeletePeriodResponse>({
    path: `/health-cycle/periods/${encodeURIComponent(periodId)}`,
    method: 'DELETE',
    token
  })
}

export function getForecast (token: string, query: { startDate?: string; cycleDays?: number; periodDays?: number } = {}) {
  const params = new URLSearchParams()
  if (query.startDate) params.set('startDate', query.startDate)
  if (query.cycleDays !== undefined) params.set('cycleDays', String(query.cycleDays))
  if (query.periodDays !== undefined) params.set('periodDays', String(query.periodDays))
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<HealthCycleForecastResponse>({
    path: `/health-cycle/forecast${suffix}`,
    token
  })
}

export function getUpcomingReminders (token: string, query: { limit?: number; days?: number } = {}) {
  const params = new URLSearchParams()
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  if (query.days !== undefined) params.set('days', String(query.days))
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<UpcomingRemindersResponse>({
    path: `/health-cycle/reminders/upcoming${suffix}`,
    token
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
