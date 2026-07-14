import Taro from '@tarojs/taro'
import { CACHE_STALE_TIME } from '../constants/cache'
import { queryKeys } from '../constants/query-keys'
import { SUBSCRIPTION_TOPUP_CACHE_KEY } from '../constants/storage'
import {
  getNotificationPreferences,
  saveNotificationSubscriptionGrants,
  type NotificationGrantSummary,
  type NotificationKind,
  type NotificationPreferencesResponse,
  type NotificationSyncStatus
} from '../services/notifications'
import { buildApiUrl } from '../services/http'
import { useAuthStore } from '../stores/auth'
import { useSessionQueryStore } from '../stores/session-queries'
import { pickLowestCountGrants, TOPUP_BATCH_SIZE } from './subscription-topup-select'

export { pickLowestCountGrants, TOPUP_BATCH_SIZE } from './subscription-topup-select'

interface SubscriptionTopUpCache {
  token: string
  apiBaseUrl: string
  grants: NotificationGrantSummary[]
  updatedAt: number
}

const RECONCILE_EVERY_MS = 60000

let cachedGrants: NotificationGrantSummary[] = []
let cachedToken: string | null = null
let inFlight = false
let lastReconcileAt = 0
let prefetchInFlight: Promise<void> | null = null

export function rememberSubscriptionGrants (
  grants: NotificationGrantSummary[] | undefined | null,
  token?: string | null
) {
  if (!Array.isArray(grants)) return
  cachedGrants = grants
    .filter(item => typeof item?.templateId === 'string' && item.templateId.length > 0)
    .map(item => ({
      kind: item.kind,
      templateId: item.templateId,
      status: item.status,
      availableCount: Math.max(0, Number(item.availableCount) || 0)
    }))
  if (token) cachedToken = token
  persistTopUpCache()
}

export async function prefetchSubscriptionGrants (options: { force?: boolean } = {}) {
  if (prefetchInFlight) return prefetchInFlight
  prefetchInFlight = (async () => {
    try {
      const token = await resolveToken()
      if (!token) return
      cachedToken = token
      const preferences = await loadPreferences(token, options.force === true)
      rememberSubscriptionGrants(preferences.grants, token)
      lastReconcileAt = Date.now()
    } catch {
      // ignore background prefetch failures
    } finally {
      prefetchInFlight = null
    }
  })()
  return prefetchInFlight
}

/**
 * Call from a real user gesture (tab / button tap).
 * Must start requestSubscribeMessage without awaiting network first.
 * inFlight only covers the WeChat subscribe call so the next gesture can top up ASAP.
 * Do not call this on a gesture that already invokes requestSubscribeMessage for a specific template.
 */
export function topUpSubscriptionsOnUserGesture () {
  if (inFlight) return

  hydrateFromStorage()
  const token = cachedToken || useAuthStore().accessToken
  if (!token) {
    void prefetchSubscriptionGrants()
    return
  }
  cachedToken = token

  if (!cachedGrants.length) {
    void prefetchSubscriptionGrants()
    return
  }

  const batch = pickLowestCountGrants(cachedGrants, TOPUP_BATCH_SIZE)
  if (!batch.length) return

  inFlight = true
  const templateIds = batch.map(item => item.templateId)

  void (Taro.requestSubscribeMessage as (option: { tmplIds: string[] }) => Promise<Record<string, string>>)({
    tmplIds: templateIds
  })
    .then(result => {
      const accepted: NotificationKind[] = []
      const rejected: NotificationKind[] = []

      batch.forEach((item, index) => {
        const status = mapSubscribeStatus(result[templateIds[index]] as string | undefined)
        if (status === 'accepted') accepted.push(item.kind)
        else if (status === 'rejected' || status === 'ban') rejected.push(item.kind)
      })

      // Optimistic local update first so the next gesture sees new counts immediately.
      if (accepted.length || rejected.length) {
        cachedGrants = cachedGrants.map(item => {
          if (accepted.includes(item.kind)) {
            return {
              ...item,
              status: 'accepted' as const,
              availableCount: item.availableCount + 1
            }
          }
          if (rejected.includes(item.kind)) {
            return { ...item, status: 'rejected' as const }
          }
          return item
        })
        persistTopUpCache()
      }

      // Persist grants in background; never block the next top-up on network.
      void persistGrantResults(token, accepted, rejected)
    })
    .catch(() => {
      // Never block the primary gesture on top-up failures.
    })
    .finally(() => {
      inFlight = false
    })
}

/** @deprecated Prefer topUpSubscriptionsOnUserGesture */
export function topUpSubscriptionsOnTabSwitch () {
  topUpSubscriptionsOnUserGesture()
}

async function persistGrantResults (
  token: string,
  accepted: NotificationKind[],
  rejected: NotificationKind[]
) {
  const items = [
    ...accepted.map(kind => ({ kind, status: 'accepted' as const })),
    ...rejected.map(kind => ({ kind, status: 'rejected' as const }))
  ]
  if (!items.length) return

  try {
    await saveNotificationSubscriptionGrants(token, items)
  } catch {
    // keep optimistic cache; reconcile later
  }

  const now = Date.now()
  if (now - lastReconcileAt < RECONCILE_EVERY_MS) return
  try {
    const preferences = await loadPreferences(token, true)
    rememberSubscriptionGrants(preferences.grants, token)
    lastReconcileAt = now
  } catch {
    // keep optimistic cache
  }
}

async function resolveToken () {
  const authStore = useAuthStore()
  if (!authStore.accessToken) {
    try {
      await authStore.bootstrap()
    } catch {
      return null
    }
  }
  return authStore.accessToken
}

async function loadPreferences (token: string, force: boolean) {
  const queryStore = useSessionQueryStore()
  const key = queryKeys.notificationPreferences()
  const preferences = await queryStore.ensure(
    key,
    CACHE_STALE_TIME.preferences,
    async () => getNotificationPreferences(token),
    { force }
  )
  return preferences as NotificationPreferencesResponse
}

function mapSubscribeStatus (status: string | undefined): NotificationSyncStatus {
  if (status === 'accept') return 'accepted'
  if (status === 'ban') return 'ban'
  if (status === 'filter') return 'filter'
  return 'rejected'
}

function resolveApiBaseUrl () {
  const base = (__API_BASE_URL__ || 'http://127.0.0.1:3000/api/v1').replace(/\/$/, '')
  return base || buildApiUrl('/').replace(/\/$/, '')
}

function persistTopUpCache () {
  if (!cachedToken || !cachedGrants.length) return
  const payload: SubscriptionTopUpCache = {
    token: cachedToken,
    apiBaseUrl: resolveApiBaseUrl(),
    grants: cachedGrants,
    updatedAt: Date.now()
  }
  try {
    Taro.setStorageSync(SUBSCRIPTION_TOPUP_CACHE_KEY, payload)
  } catch {
    // storage is best-effort for native tab-bar top-up
  }
}

function hydrateFromStorage () {
  if (cachedGrants.length && cachedToken) return
  try {
    const stored = Taro.getStorageSync(SUBSCRIPTION_TOPUP_CACHE_KEY) as SubscriptionTopUpCache | undefined
    if (!stored || typeof stored !== 'object') return
    if (typeof stored.token === 'string' && stored.token) cachedToken = stored.token
    if (Array.isArray(stored.grants)) {
      cachedGrants = stored.grants
        .filter(item => typeof item?.templateId === 'string' && item.templateId.length > 0)
        .map(item => ({
          kind: item.kind,
          templateId: item.templateId,
          status: item.status,
          availableCount: Math.max(0, Number(item.availableCount) || 0)
        }))
    }
  } catch {
    // ignore
  }
}
