import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  endPeriodEvent,
  getCalendar,
  getDailyLogOptions,
  getSettings,
  getTrends,
  saveDailyLog,
  startPeriodEvent,
  updateSettings as updateSettingsRequest
} from '../services/health-cycle'
import type {
  DailyLogOptionsResponse,
  HealthCycleCalendarQuery,
  HealthCycleCalendarResponse,
  HealthCyclePeriodEventRequest,
  HealthCycleSettingsResponse,
  HealthCycleTrendsResponse,
  UpdateHealthCycleSettingsRequest,
  UpsertHealthCycleDailyLogRequest
} from '../services/health-cycle'
import { useAuthStore } from './auth'

export const useHealthCycleStore = defineStore('health-cycle', () => {
  const calendar = ref<HealthCycleCalendarResponse | null>(null)
  const options = ref<DailyLogOptionsResponse | null>(null)
  const trendSummary = ref<HealthCycleTrendsResponse | null>(null)
  const settings = ref<HealthCycleSettingsResponse | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastError = ref<string | null>(null)
  const lastCalendarQuery = ref<HealthCycleCalendarQuery | null>(null)

  const calendarDays = computed(() => calendar.value?.days ?? [])
  const today = computed(() => calendar.value?.today ?? '')
  const selectedDateDefault = computed(() => calendar.value?.selectedDateDefault ?? today.value)
  const hasCalendarData = computed(() => calendarDays.value.length > 0)

  async function loadCalendar (query: HealthCycleCalendarQuery) {
    isLoading.value = true
    lastError.value = null
    lastCalendarQuery.value = query
    try {
      const token = await requireAccessToken()
      calendar.value = await getCalendar(token, query)
      return calendar.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function reloadCalendar () {
    if (!lastCalendarQuery.value) return null
    return loadCalendar(lastCalendarQuery.value)
  }

  async function loadOptions () {
    if (options.value) {
      return options.value
    }
    const token = await requireAccessToken()
    options.value = await getDailyLogOptions(token)
    return options.value
  }

  async function saveDailyState (logDate: string, payload: UpsertHealthCycleDailyLogRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const log = await saveDailyLog(token, logDate, payload)
      await reloadCalendar()
      return log
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function startPeriod (payload: HealthCyclePeriodEventRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const result = await startPeriodEvent(token, payload)
      await reloadCalendar()
      return result
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function endPeriod (payload: HealthCyclePeriodEventRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const result = await endPeriodEvent(token, payload)
      await reloadCalendar()
      return result
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function loadTrends () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      trendSummary.value = await getTrends(token)
      return trendSummary.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function loadSettings () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      settings.value = await getSettings(token)
      return settings.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function updateSettings (payload: UpdateHealthCycleSettingsRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      settings.value = await updateSettingsRequest(token, payload)
      await reloadCalendar()
      return settings.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function bootstrapCalendar (query: HealthCycleCalendarQuery) {
    await Promise.all([
      loadCalendar(query),
      loadOptions(),
      loadTrends(),
      loadSettings()
    ])
  }

  async function requireAccessToken () {
    const authStore = useAuthStore()

    if (!authStore.accessToken) {
      await authStore.bootstrap()
    }

    if (!authStore.accessToken) {
      throw new Error('Authentication is required.')
    }

    return authStore.accessToken
  }

  function getErrorMessage (error: unknown) {
    return error instanceof Error ? error.message : 'Request failed.'
  }

  return {
    calendar,
    calendarDays,
    options,
    trendSummary,
    settings,
    isLoading,
    isSaving,
    lastError,
    today,
    selectedDateDefault,
    hasCalendarData,
    loadCalendar,
    reloadCalendar,
    loadOptions,
    saveDailyState,
    startPeriod,
    endPeriod,
    loadTrends,
    loadSettings,
    updateSettings,
    bootstrapCalendar
  }
})

export function formatHealthDate (value: string | null | undefined) {
  if (!value) return '暂无'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatOptionalNumber (value: number | null | undefined, suffix = '') {
  if (value === null || value === undefined || !Number.isFinite(value)) return '暂无'
  return `${String(Math.round(value * 100) / 100)}${suffix}`
}
