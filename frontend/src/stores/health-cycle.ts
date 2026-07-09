import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  createPeriod as createPeriodRequest,
  deletePeriod as deletePeriodRequest,
  getDailyBriefing,
  getDailyLogOptions,
  getSettings,
  getTrends,
  listPeriods,
  quickUpsertDailyLog,
  updatePeriod as updatePeriodRequest,
  updateSettings as updateSettingsRequest
} from '../services/health-cycle'
import type {
  CreateHealthCyclePeriodRequest,
  DailyBriefingResponse,
  DailyLogOptionsResponse,
  HealthCyclePeriodResponse,
  HealthCycleSettingsResponse,
  HealthCycleTrendsResponse,
  QuickHealthCycleDailyLogRequest,
  UpdateHealthCyclePeriodRequest,
  UpdateHealthCycleSettingsRequest
} from '../services/health-cycle'
import { useAuthStore } from './auth'

export const useHealthCycleStore = defineStore('health-cycle', () => {
  const dailyBriefing = ref<DailyBriefingResponse | null>(null)
  const options = ref<DailyLogOptionsResponse | null>(null)
  const periods = ref<HealthCyclePeriodResponse[]>([])
  const trendSummary = ref<HealthCycleTrendsResponse | null>(null)
  const settings = ref<HealthCycleSettingsResponse | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastError = ref<string | null>(null)

  const primaryReminderText = computed(() => dailyBriefing.value?.primaryReminder?.message ?? '今天还没有特别提醒。')
  const periodCount = computed(() => periods.value.length)
  const hasLowConfidence = computed(() => {
    const summary = dailyBriefing.value?.summary
    return summary ? summary.confidenceLevel === 'low' || summary.isIrregular : false
  })

  async function loadDailyBriefing (date?: string) {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      dailyBriefing.value = await getDailyBriefing(token, date)
      return dailyBriefing.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function loadOptions () {
    if (options.value) {
      return options.value
    }
    const token = await requireAccessToken()
    options.value = await getDailyLogOptions(token)
    return options.value
  }

  async function quickLog (payload: QuickHealthCycleDailyLogRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const log = await quickUpsertDailyLog(token, payload)
      await loadDailyBriefing(payload.logDate)
      return log
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function loadPeriods () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      periods.value = await listPeriods(token)
      return periods.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function createPeriod (payload: CreateHealthCyclePeriodRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const period = await createPeriodRequest(token, payload)
      await Promise.all([loadPeriods(), loadDailyBriefing()])
      return period
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function updatePeriod (periodId: string, payload: UpdateHealthCyclePeriodRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const period = await updatePeriodRequest(token, periodId, payload)
      await Promise.all([loadPeriods(), loadDailyBriefing()])
      return period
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
      await deletePeriodRequest(token, periodId)
      await Promise.all([loadPeriods(), loadDailyBriefing()])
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
      await loadDailyBriefing()
      return settings.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function bootstrapDashboard () {
    await Promise.all([
      loadDailyBriefing(),
      loadOptions(),
      loadPeriods(),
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
    dailyBriefing,
    options,
    periods,
    trendSummary,
    settings,
    isLoading,
    isSaving,
    lastError,
    primaryReminderText,
    periodCount,
    hasLowConfidence,
    loadDailyBriefing,
    loadOptions,
    quickLog,
    loadPeriods,
    createPeriod,
    updatePeriod,
    deletePeriod,
    loadTrends,
    loadSettings,
    updateSettings,
    bootstrapDashboard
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
