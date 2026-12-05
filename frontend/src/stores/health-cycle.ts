import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  deletePeriodEvent,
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
import { registerSessionResource } from '../utils/session-resource-registry'

interface LoadCalendarOptions {
  activate?: boolean
  force?: boolean
  silent?: boolean
}

const CALENDAR_CACHE_LIMIT = 12

export const useHealthCycleStore = defineStore('health-cycle', () => {
  const calendar = ref<HealthCycleCalendarResponse | null>(null)
  const calendarCache = ref<Record<string, HealthCycleCalendarResponse>>({})
  const options = ref<DailyLogOptionsResponse | null>(null)
  const trendSummary = ref<HealthCycleTrendsResponse | null>(null)
  const settings = ref<HealthCycleSettingsResponse | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastError = ref<string | null>(null)
  const pendingFocusDate = ref<string | null>(null)
  const lastCalendarQuery = ref<HealthCycleCalendarQuery | null>(null)
  const activeCalendarKey = ref('')
  const calendarRequests = new Map<string, Promise<HealthCycleCalendarResponse>>()
  let calendarCacheOrder: string[] = []
  // A write invalidates requests already in flight so stale responses cannot repopulate the cache.
  let calendarCacheVersion = 0

  const calendarDays = computed(() => calendar.value?.days ?? [])
  const today = computed(() => calendar.value?.today ?? '')
  const selectedDateDefault = computed(() => calendar.value?.selectedDateDefault ?? today.value)
  const hasCalendarData = computed(() => calendarDays.value.length > 0)

  async function loadCalendar (query: HealthCycleCalendarQuery, loadOptions: LoadCalendarOptions = {}) {
    const { activate = true, force = false, silent = false } = loadOptions
    const cacheKey = getCalendarCacheKey(query)
    const cached = calendarCache.value[cacheKey]

    if (activate) {
      activeCalendarKey.value = cacheKey
      lastCalendarQuery.value = query
      lastError.value = null
      if (cached) {
        calendar.value = cached
      }
    }

    if (cached && !force) {
      return cached
    }

    const requestVersion = calendarCacheVersion
    const requestKey = `${requestVersion}:${cacheKey}`
    let request = calendarRequests.get(requestKey)
    if (!request) {
      request = requireAccessToken().then(token => getCalendar(token, query))
      calendarRequests.set(requestKey, request)
    }

    try {
      const result = await request
      if (requestVersion === calendarCacheVersion) {
        setCachedCalendar(cacheKey, result)
        if (activate && activeCalendarKey.value === cacheKey) {
          calendar.value = result
        }
      }
      return result
    } catch (error) {
      if (!silent && activeCalendarKey.value === cacheKey) {
        lastError.value = getErrorMessage(error)
      }
      throw error
    } finally {
      if (calendarRequests.get(requestKey) === request) {
        calendarRequests.delete(requestKey)
      }
    }
  }

  async function prefetchCalendar (query: HealthCycleCalendarQuery) {
    return loadCalendar(query, { activate: false, silent: true })
  }

  function getCachedCalendar (query: HealthCycleCalendarQuery) {
    return calendarCache.value[getCalendarCacheKey(query)] ?? null
  }

  async function reloadCalendar () {
    if (!lastCalendarQuery.value) return null
    return loadCalendar(lastCalendarQuery.value, { force: true })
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
      invalidateInactiveCalendarCache()
      trendSummary.value = null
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
      invalidateInactiveCalendarCache()
      trendSummary.value = null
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
      invalidateInactiveCalendarCache()
      trendSummary.value = null
      await reloadCalendar()
      return result
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function deletePeriod (periodId: string) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const result = await deletePeriodEvent(token, periodId)
      invalidateInactiveCalendarCache()
      trendSummary.value = null
      await reloadCalendar()
      return result
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function loadTrends (force = false) {
    if (trendSummary.value && !force) {
      return trendSummary.value
    }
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

  async function loadSettings (force = false) {
    if (settings.value && !force) {
      return settings.value
    }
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
      invalidateInactiveCalendarCache()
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

  function getCalendarCacheKey (query: HealthCycleCalendarQuery) {
    const selectedMonth = query.selectedDate?.slice(0, 7) ?? ''
    return `${query.startDate}:${query.endDate}:${selectedMonth}`
  }

  function setCachedCalendar (cacheKey: string, result: HealthCycleCalendarResponse) {
    const nextCache = {
      ...calendarCache.value,
      [cacheKey]: result
    }
    calendarCacheOrder = calendarCacheOrder.filter(key => key !== cacheKey)
    calendarCacheOrder.push(cacheKey)

    while (calendarCacheOrder.length > CALENDAR_CACHE_LIMIT) {
      const oldestKey = calendarCacheOrder.shift()
      if (!oldestKey) break
      if (oldestKey === activeCalendarKey.value) {
        calendarCacheOrder.push(oldestKey)
        continue
      }
      delete nextCache[oldestKey]
    }

    calendarCache.value = nextCache
  }

  function invalidateInactiveCalendarCache () {
    calendarCacheVersion += 1
    const activeKey = activeCalendarKey.value
    const activeValue = activeKey ? calendarCache.value[activeKey] : null
    calendarCache.value = activeKey && activeValue ? { [activeKey]: activeValue } : {}
    calendarCacheOrder = activeKey && activeValue ? [activeKey] : []
  }

  function requestFocusDate (date: string) {
    pendingFocusDate.value = date
  }

  function consumePendingFocusDate () {
    const next = pendingFocusDate.value
    pendingFocusDate.value = null
    return next
  }

  registerSessionResource(() => {
    calendarCacheVersion += 1
    calendarRequests.clear()
    calendarCacheOrder = []
    calendar.value = null
    calendarCache.value = {}
    options.value = null
    trendSummary.value = null
    settings.value = null
    lastCalendarQuery.value = null
    activeCalendarKey.value = ''
    lastError.value = null
    pendingFocusDate.value = null
  })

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
    prefetchCalendar,
    getCachedCalendar,
    reloadCalendar,
    loadOptions,
    saveDailyState,
    startPeriod,
    endPeriod,
    deletePeriod,
    loadTrends,
    loadSettings,
    updateSettings,
    bootstrapCalendar,
    requestFocusDate,
    consumePendingFocusDate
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
