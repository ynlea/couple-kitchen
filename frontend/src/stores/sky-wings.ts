import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  SKY_MAP_GROUPS,
  SKY_WINGS_REBIRTH_WING,
  SKY_WINGS_ROUND_CAPACITY,
  SKY_WINGS_STORAGE_KEY,
  applySkyMapChildChange,
  findSkyMapChild,
  normalizeSkyMapChildIds,
  resolveSkyWingLevel,
  sumSkyMapChildWings
} from '../constants/sky-wings'
import { ApiError } from '../services/http'
import {
  getSkyWingsState,
  importSkyWingsState,
  saveSkyWingsState
} from '../services/sky-wings'
import type {
  SkyWingsLastUpdatedByResponse,
  SkyWingsStateResponse
} from '../services/sky-wings'
import { registerSessionResource } from '../utils/session-resource-registry'
import { useAuthStore } from './auth'

/**
 * 单个光遇账号的状态。
 * 翼数只存 baseWings 一个来源，永久翼按 baseWings - 1 推导展示。
 */
export interface SkyWingAccount {
  id: string
  name: string
  /** 基础翼：献祭后回到重生之路时的翼数，已包含永久翼 + 重生门 1 翼。 */
  baseWings: number
  /** 本轮已跑过的小图 id，重置献祭时清空。 */
  collectedChildIds: string[]
  createdAt: number
  updatedAt: number
}

export type SkyWingHistoryKind = 'run' | 'reset' | 'adjust'
export interface SkyWingHistoryEntry {
  id: string
  kind: SkyWingHistoryKind
  label: string
  createdAt: number
  /** 受影响的账号 id 与当时名字快照，确保详情页过滤和改名后仍准确。 */
  accountIds?: string[]
  accountNames?: string[]
  /** 简短补充说明（如本次记过的图名或重置后的基础翼）。 */
  detail?: string
  /** 撤销需要把账号恢复到变更前的快照。 */
  accounts: SkyWingAccount[]
}

export interface SkyWingsSnapshot {
  accounts: SkyWingAccount[]
  history: SkyWingHistoryEntry[]
}

export type SkyWingsStorageMode = 'local' | 'cloud'

export interface SkyWingsSyncResult {
  status: 'local' | 'synced' | 'uploaded' | 'conflict' | 'error'
  uploadedCount?: number
}

export interface SkyWingBatchChangeResult {
  changedAccountIds: string[]
  deltas: Record<string, number>
  totalDelta: number
}

interface SkyWingsCloudCache {
  householdId: string
  version: number
  accounts: SkyWingAccount[]
  history: SkyWingHistoryEntry[]
  lastUpdatedBy: SkyWingsLastUpdatedByResponse | null
  updatedAt: string | null
}

const HISTORY_LIMIT = 60
const SKY_WINGS_CLOUD_CACHE_KEY = 'sky-wings:cloud-cache:v1'

function createId (prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function normalizeWings (value: unknown, fallback: number) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(0, Math.round(parsed))
}

/** 基础翼至少包含重生门那 1 翼，避免旧数据出现 0 翼账号。 */
function normalizeBaseWings (value: unknown) {
  return Math.max(SKY_WINGS_REBIRTH_WING, normalizeWings(value, SKY_WINGS_REBIRTH_WING))
}

function normalizeAccount (value: unknown): SkyWingAccount | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<SkyWingAccount> & { permanentWings?: unknown }
  if (typeof raw.id !== 'string' || !raw.id) return null

  // 旧数据只有 permanentWings 时按「永久翼 + 重生门 1 翼」迁移成 baseWings。
  const legacyPermanent = Number(raw.permanentWings)
  const hasLegacyPermanent = Number.isFinite(legacyPermanent)
  const baseWings = raw.baseWings === undefined
    ? normalizeBaseWings(hasLegacyPermanent ? legacyPermanent + SKY_WINGS_REBIRTH_WING : SKY_WINGS_REBIRTH_WING)
    : normalizeBaseWings(raw.baseWings)

  // 规范化已收集的小图 id：把旧版未拆分主图 id 平滑展开为新版小地图，并过滤失效键。
  const collectedChildIds = normalizeSkyMapChildIds(raw.collectedChildIds)
  const createdAt = Number(raw.createdAt)

  return {
    id: raw.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '未命名',
    baseWings,
    collectedChildIds,
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now()
  }
}

function normalizeHistoryEntry (value: unknown): SkyWingHistoryEntry | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<SkyWingHistoryEntry>
  if (typeof raw.id !== 'string' || !raw.id) return null
  const kind = raw.kind
  if (kind !== 'run' && kind !== 'reset' && kind !== 'adjust') return null

  const accounts = Array.isArray(raw.accounts)
    ? raw.accounts.map(normalizeAccount).filter((account): account is SkyWingAccount => account !== null)
    : []
  const accountIds = Array.isArray(raw.accountIds)
    ? raw.accountIds.filter((id): id is string => typeof id === 'string' && Boolean(id))
    : undefined
  const accountNames = Array.isArray(raw.accountNames)
    ? raw.accountNames.filter((name): name is string => typeof name === 'string' && Boolean(name))
    : undefined

  return {
    id: raw.id,
    kind,
    label: typeof raw.label === 'string' ? raw.label : '',
    createdAt: Number(raw.createdAt) || Date.now(),
    ...(accountIds && accountIds.length > 0 ? { accountIds } : {}),
    ...(accountNames && accountNames.length > 0 ? { accountNames } : {}),
    ...(typeof raw.detail === 'string' && raw.detail ? { detail: raw.detail } : {}),
    accounts
  }
}

function normalizeSnapshot (rawAccounts: unknown, rawHistory: unknown): SkyWingsSnapshot {
  const seenIds = new Set<string>()
  const accounts = (Array.isArray(rawAccounts) ? rawAccounts : [])
    .map(normalizeAccount)
    .filter((account): account is SkyWingAccount => {
      if (account === null || seenIds.has(account.id)) return false
      seenIds.add(account.id)
      return true
    })
  const history = Array.isArray(rawHistory)
    ? rawHistory.map(normalizeHistoryEntry).filter((entry): entry is SkyWingHistoryEntry => entry !== null)
    : []

  return {
    accounts,
    history: history.slice(0, HISTORY_LIMIT)
  }
}

function readLegacyLocalSnapshot (): SkyWingsSnapshot {
  try {
    const stored = Taro.getStorageSync(SKY_WINGS_STORAGE_KEY) as unknown
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return { accounts: [], history: [] }
    }
    const raw = stored as Partial<SkyWingsSnapshot>
    return normalizeSnapshot(raw.accounts, raw.history)
  } catch (error) {
    console.warn('Failed to read sky wings storage.', error)
    return { accounts: [], history: [] }
  }
}

function persistLegacyLocalSnapshot (snapshot: SkyWingsSnapshot) {
  try {
    Taro.setStorageSync(SKY_WINGS_STORAGE_KEY, snapshot)
  } catch (error) {
    console.warn('Failed to write sky wings storage.', error)
  }
}

function clearLegacyLocalSnapshot () {
  try {
    Taro.removeStorageSync(SKY_WINGS_STORAGE_KEY)
  } catch (error) {
    console.warn('Failed to clear legacy sky wings storage.', error)
  }
}

function readCloudCache (householdId: string): SkyWingsCloudCache | null {
  try {
    const stored = Taro.getStorageSync(SKY_WINGS_CLOUD_CACHE_KEY) as unknown
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return null
    const raw = stored as Partial<SkyWingsCloudCache>
    if (raw.householdId !== householdId) return null
    const snapshot = normalizeSnapshot(raw.accounts, raw.history)
    return {
      householdId,
      version: Number.isInteger(raw.version) && (raw.version ?? 0) >= 0 ? Number(raw.version) : 0,
      accounts: snapshot.accounts,
      history: snapshot.history,
      lastUpdatedBy: raw.lastUpdatedBy ?? null,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
    }
  } catch (error) {
    console.warn('Failed to read sky wings cloud cache.', error)
    return null
  }
}

function writeCloudCache (cache: SkyWingsCloudCache) {
  try {
    Taro.setStorageSync(SKY_WINGS_CLOUD_CACHE_KEY, cache)
  } catch (error) {
    console.warn('Failed to write sky wings cloud cache.', error)
  }
}

export const useSkyWingsStore = defineStore('sky-wings', () => {
  const initialLocal = readLegacyLocalSnapshot()
  const accounts = ref<SkyWingAccount[]>(initialLocal.accounts)
  const history = ref<SkyWingHistoryEntry[]>(initialLocal.history)

  const storageMode = ref<SkyWingsStorageMode>('local')
  const cloudHouseholdId = ref<string | null>(null)
  const cloudVersion = ref(0)
  const lastUpdatedBy = ref<SkyWingsLastUpdatedByResponse | null>(null)
  const cloudUpdatedAt = ref<string | null>(null)
  const isLoading = ref(false)
  const isSyncing = ref(false)
  const isResolvingMigration = ref(false)
  const hasUnsavedChanges = ref(false)
  const syncError = ref<string | null>(null)
  const pendingLocalMigration = ref<SkyWingsSnapshot | null>(null)

  let activeSyncPromise: Promise<SkyWingsSyncResult> | null = null
  let isSaveLoopRunning = false
  let hasQueuedSave = false

  const hasAccounts = computed(() => accounts.value.length > 0)
  const isCloudMode = computed(() => storageMode.value === 'cloud')

  /** 每个账号的当前翼数、翼级与本轮进度，页面直接消费。 */
  const accountViews = computed(() => accounts.value.map(account => {
    const collectedWings = sumSkyMapChildWings(account.collectedChildIds)
    const currentWings = account.baseWings + collectedWings
    return {
      account,
      currentWings,
      wingLevel: resolveSkyWingLevel(currentWings),
      collectedWings,
      missingWings: Math.max(0, SKY_WINGS_ROUND_CAPACITY - collectedWings),
      isRoundFull: collectedWings >= SKY_WINGS_ROUND_CAPACITY,
      collectedCount: account.collectedChildIds.length,
      collectedChildIds: new Set(account.collectedChildIds)
    }
  }))

  registerSessionResource(() => {
    const localSnapshot = readLegacyLocalSnapshot()
    accounts.value = localSnapshot.accounts
    history.value = localSnapshot.history
    storageMode.value = 'local'
    cloudHouseholdId.value = null
    cloudVersion.value = 0
    lastUpdatedBy.value = null
    cloudUpdatedAt.value = null
    isLoading.value = false
    isSyncing.value = false
    isResolvingMigration.value = false
    hasUnsavedChanges.value = false
    syncError.value = null
    pendingLocalMigration.value = null
    activeSyncPromise = null
    hasQueuedSave = false
  })

  function applyRemoteState (remote: SkyWingsStateResponse, householdId: string) {
    const normalized = normalizeSnapshot(remote.accounts, remote.history)
    accounts.value = normalized.accounts
    history.value = normalized.history
    storageMode.value = 'cloud'
    cloudHouseholdId.value = householdId
    cloudVersion.value = remote.version
    lastUpdatedBy.value = remote.lastUpdatedBy
    cloudUpdatedAt.value = remote.updatedAt
    writeCloudCache({
      householdId,
      version: remote.version,
      accounts: normalized.accounts,
      history: normalized.history,
      lastUpdatedBy: remote.lastUpdatedBy,
      updatedAt: remote.updatedAt
    })
  }

  /**
   * 同步空间云端状态：
   * - 未登录或未加入空间时停留在 local 模式；
   * - 首次进入新版本且本机有旧数据时：云端为空则自动上传，云端已有数据则挂起冲突待用户确认。
   */
  async function syncWithCloud (options: { force?: boolean; silent?: boolean } = {}): Promise<SkyWingsSyncResult> {
    if (activeSyncPromise && !options.force) {
      return activeSyncPromise
    }

    const run = async (): Promise<SkyWingsSyncResult> => {
      const authStore = useAuthStore()
      if (!authStore.accessToken) {
        try {
          await authStore.bootstrap()
        } catch {
          // 离线或会话检查失败时保留本机可用状态
        }
      }

      const token = authStore.accessToken
      const householdId = authStore.household?.id ?? null
      if (!token || !householdId) {
        storageMode.value = 'local'
        cloudHouseholdId.value = null
        pendingLocalMigration.value = null
        return { status: 'local' }
      }

      // 首次切入该空间时先用本机云端缓存预填，减少白屏闪烁
      if (cloudHouseholdId.value !== householdId && !hasUnsavedChanges.value) {
        const cached = readCloudCache(householdId)
        if (cached) {
          accounts.value = cached.accounts
          history.value = cached.history
          cloudVersion.value = cached.version
          lastUpdatedBy.value = cached.lastUpdatedBy
          cloudUpdatedAt.value = cached.updatedAt
          storageMode.value = 'cloud'
          cloudHouseholdId.value = householdId
        }
      }

      // 若此前因网络抖动有未落盘的云端修改，优先补传再拉取
      if (hasUnsavedChanges.value && storageMode.value === 'cloud' && cloudHouseholdId.value === householdId) {
        await flushCloudSaves({ silent: options.silent })
        if (hasUnsavedChanges.value) {
          return { status: 'error' }
        }
      }

      isLoading.value = true
      syncError.value = null
      try {
        const remote = await getSkyWingsState(token)
        const localLegacy = readLegacyLocalSnapshot()

        if (localLegacy.accounts.length > 0) {
          if (!remote.exists || remote.accounts.length === 0) {
            const imported = await importSkyWingsState(token, {
              mode: 'upload_if_empty',
              accounts: localLegacy.accounts,
              history: localLegacy.history
            })
            applyRemoteState(imported.state, householdId)

            if (imported.outcome === 'uploaded') {
              clearLegacyLocalSnapshot()
              pendingLocalMigration.value = null
              return { status: 'uploaded', uploadedCount: localLegacy.accounts.length }
            }

            // 极短并发窗口内另一半刚好先传完了，保留本机数据等待确认
            pendingLocalMigration.value = localLegacy
            return { status: 'conflict' }
          }

          // 云端已有数据且本机也有未迁移账号：不覆盖，挂起让用户选择合并或用云端
          applyRemoteState(remote, householdId)
          pendingLocalMigration.value = localLegacy
          return { status: 'conflict' }
        }

        applyRemoteState(remote, householdId)
        if (localLegacy.history.length > 0) {
          clearLegacyLocalSnapshot()
        }
        pendingLocalMigration.value = null
        return { status: 'synced' }
      } catch (error) {
        syncError.value = error instanceof Error ? error.message : '拉取空间光翼数据失败'
        if (!options.silent) {
          Taro.showToast({
            title: '云端同步失败，可稍后刷新重试',
            icon: 'none',
            duration: 2000
          })
        }
        return { status: 'error' }
      } finally {
        isLoading.value = false
      }
    }

    const promise = run().finally(() => {
      if (activeSyncPromise === promise) {
        activeSyncPromise = null
      }
    })
    activeSyncPromise = promise
    return promise
  }

  /** 处理本机旧数据与空间已有云端数据的冲突：合并进空间或放弃本机改用云端。 */
  async function resolveLocalMigration (action: 'merge' | 'use-cloud'): Promise<boolean> {
    const pending = pendingLocalMigration.value
    if (!pending) return true

    if (action === 'use-cloud') {
      clearLegacyLocalSnapshot()
      pendingLocalMigration.value = null
      syncError.value = null
      return true
    }

    const authStore = useAuthStore()
    const token = authStore.accessToken
    const householdId = authStore.household?.id ?? cloudHouseholdId.value
    if (!token || !householdId) {
      syncError.value = '当前未登录或未加入空间，无法合并到云端'
      return false
    }

    isResolvingMigration.value = true
    syncError.value = null
    try {
      const merged = await importSkyWingsState(token, {
        mode: 'merge',
        accounts: pending.accounts,
        history: pending.history
      })
      applyRemoteState(merged.state, householdId)
      clearLegacyLocalSnapshot()
      pendingLocalMigration.value = null
      return true
    } catch (error) {
      syncError.value = error instanceof Error ? error.message : '合并到空间失败，请重试'
      return false
    } finally {
      isResolvingMigration.value = false
    }
  }

  async function retryCloudSync () {
    if (storageMode.value === 'cloud' && hasUnsavedChanges.value) {
      await flushCloudSaves({ silent: false })
      return
    }
    await syncWithCloud({ force: true })
  }

  async function flushCloudSaves (options: { silent?: boolean } = {}) {
    if (isSaveLoopRunning) {
      hasQueuedSave = true
      return
    }

    isSaveLoopRunning = true
    isSyncing.value = true
    try {
      do {
        hasQueuedSave = false
        if (storageMode.value !== 'cloud') break
        const authStore = useAuthStore()
        const token = authStore.accessToken
        const householdId = cloudHouseholdId.value ?? authStore.household?.id ?? null
        if (!token || !householdId) {
          syncError.value = '登录状态已失效，请重新登录后同步'
          break
        }

        const payloadAccounts = cloneAccounts()
        const payloadHistory = history.value.slice(0, HISTORY_LIMIT)
        const saved = await saveSkyWingsState(token, {
          accounts: payloadAccounts,
          history: payloadHistory,
          expectedVersion: cloudVersion.value
        })

        cloudVersion.value = saved.version
        lastUpdatedBy.value = saved.lastUpdatedBy
        cloudUpdatedAt.value = saved.updatedAt
        syncError.value = null

        if (!hasQueuedSave) {
          applyRemoteState(saved, householdId)
          hasUnsavedChanges.value = false
        }
      } while (hasQueuedSave)
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 409) {
        hasQueuedSave = false
        hasUnsavedChanges.value = false
        syncError.value = '空间数据刚被另一半更新，已为你刷新'
        const token = useAuthStore().accessToken
        const householdId = cloudHouseholdId.value ?? useAuthStore().household?.id ?? null
        if (token && householdId) {
          try {
            const latest = await getSkyWingsState(token)
            applyRemoteState(latest, householdId)
          } catch {
            // 保持原错误提示
          }
        }
        if (!options.silent) {
          Taro.showToast({
            title: '空间数据已由对方更新，已为你刷新',
            icon: 'none',
            duration: 2200
          })
        }
      } else {
        syncError.value = error instanceof Error ? error.message : '云端保存失败，请稍后重试'
        if (!options.silent) {
          Taro.showToast({
            title: '云端保存失败，点顶部可重试同步',
            icon: 'none',
            duration: 2000
          })
        }
      }
    } finally {
      isSaveLoopRunning = false
      isSyncing.value = false
    }
  }

  function commit () {
    const snapshot: SkyWingsSnapshot = {
      accounts: accounts.value,
      history: history.value.slice(0, HISTORY_LIMIT)
    }

    if (storageMode.value !== 'cloud') {
      persistLegacyLocalSnapshot(snapshot)
      return
    }

    if (cloudHouseholdId.value) {
      writeCloudCache({
        householdId: cloudHouseholdId.value,
        version: cloudVersion.value,
        accounts: snapshot.accounts,
        history: snapshot.history,
        lastUpdatedBy: lastUpdatedBy.value,
        updatedAt: cloudUpdatedAt.value
      })
    }

    hasUnsavedChanges.value = true
    syncError.value = null
    void flushCloudSaves()
  }

  function cloneAccounts () {
    return accounts.value.map(account => ({ ...account, collectedChildIds: [...account.collectedChildIds] }))
  }

  function pushHistory (
    kind: SkyWingHistoryKind,
    label: string,
    snapshot: SkyWingAccount[],
    meta?: { accountIds?: string[], accountNames?: string[], detail?: string }
  ) {
    history.value = [
      {
        id: createId('history'),
        kind,
        label,
        createdAt: Date.now(),
        ...(meta?.accountIds?.length ? { accountIds: meta.accountIds } : {}),
        ...(meta?.accountNames?.length ? { accountNames: meta.accountNames } : {}),
        ...(meta?.detail ? { detail: meta.detail } : {}),
        accounts: snapshot
      },
      ...history.value
    ].slice(0, HISTORY_LIMIT)
  }

  function formatMapSummary (childIds: string[]) {
    const labels: string[] = []
    SKY_MAP_GROUPS.forEach(group => {
      group.children.forEach(child => {
        if (childIds.includes(child.id)) {
          labels.push(`${group.name}·${child.name}`)
        }
      })
    })
    if (labels.length <= 3) return labels.join('、')
    return `${labels.slice(0, 3).join('、')} 等 ${labels.length} 张图`
  }

  function getAccount (accountId: string) {
    return accounts.value.find(account => account.id === accountId)
  }

  function addAccount (payload: { name: string, baseWings: number }) {
    const now = Date.now()
    accounts.value = [
      ...accounts.value,
      {
        id: createId('account'),
        name: payload.name.trim() || `号 ${accounts.value.length + 1}`,
        baseWings: normalizeBaseWings(payload.baseWings),
        collectedChildIds: [],
        createdAt: now,
        updatedAt: now
      }
    ]
    commit()
  }

  function updateAccount (accountId: string, payload: { name: string, baseWings: number }) {
    const account = getAccount(accountId)
    if (!account) return
    account.name = payload.name.trim() || account.name
    account.baseWings = normalizeBaseWings(payload.baseWings)
    account.updatedAt = Date.now()
    commit()
  }

  /** 对账校准基础翼并记入历史，方便误操作后一键撤销。 */
  function adjustBaseWings (accountId: string, nextBaseWings: number, note?: string) {
    const account = getAccount(accountId)
    if (!account) return false
    const normalized = normalizeBaseWings(nextBaseWings)
    if (normalized === account.baseWings) return false

    const snapshot = cloneAccounts()
    const prevBase = account.baseWings
    account.baseWings = normalized
    account.updatedAt = Date.now()

    pushHistory('adjust', `${account.name} 基础翼 ${prevBase} → ${normalized}`, snapshot, {
      accountIds: [account.id],
      accountNames: [account.name],
      detail: note || `永久翼 ${Math.max(0, prevBase - SKY_WINGS_REBIRTH_WING)} → ${Math.max(0, normalized - SKY_WINGS_REBIRTH_WING)}`
    })
    commit()
    return true
  }

  function removeAccount (accountId: string) {
    accounts.value = accounts.value.filter(account => account.id !== accountId)
    commit()
  }

  /**
   * 单个账号逐图点勾 / 取消勾选（支持直接补记或撤销误点/掉翼的小图）。
   * 返回净变化的翼数（正数表示新增，负数表示取消）。
   */
  function toggleAccountChild (accountId: string, childId: string): number {
    const target = getAccount(accountId)
    if (!target) return 0
    const nextCollected = !target.collectedChildIds.includes(childId)
    return setAccountsChildState([accountId], childId, nextCollected).totalDelta
  }

  /**
   * 单个账号按大地图整组补齐或取消（例如在详情页直接点“本组全勾”或“本组取消”）。
   * 返回净变化的翼数。
   */
  function toggleAccountGroup (accountId: string, groupId: string, collected: boolean): number {
    return setAccountsGroupState([accountId], groupId, collected).totalDelta
  }

  /**
   * 多号或单号统一切换单张小图的收集状态：
   * 已经一致的账号自动跳过，不重复加分，并合并成一条可一键撤销的操作记录。
   */
  function setAccountsChildState (
    accountIds: string[],
    childId: string,
    collected: boolean
  ): SkyWingBatchChangeResult {
    const child = findSkyMapChild(childId)
    if (!child || accountIds.length === 0) {
      return { changedAccountIds: [], deltas: {}, totalDelta: 0 }
    }

    const targetIdSet = new Set(accountIds)
    const snapshot = cloneAccounts()
    const affectedAccounts: { id: string, name: string, delta: number }[] = []
    const deltas: Record<string, number> = {}
    let totalDelta = 0
    const now = Date.now()

    const nextAccounts = accounts.value.map(account => {
      if (!targetIdSet.has(account.id)) return account
      const result = applySkyMapChildChange(account.collectedChildIds, [childId], collected)
      if (result.changedIds.length === 0) return account
      totalDelta += result.deltaWings
      deltas[account.id] = result.deltaWings
      affectedAccounts.push({ id: account.id, name: account.name, delta: result.deltaWings })
      return {
        ...account,
        collectedChildIds: result.nextIds,
        updatedAt: now
      }
    })

    if (affectedAccounts.length === 0) {
      return { changedAccountIds: [], deltas: {}, totalDelta: 0 }
    }

    accounts.value = nextAccounts
    const namesLabel = affectedAccounts.map(item => item.name).join('、')
    const deltaPerAccount = affectedAccounts[0].delta
    const deltaLabel = deltaPerAccount > 0 ? `+${deltaPerAccount}` : `${deltaPerAccount}`
    const label = affectedAccounts.length === 1
      ? `${namesLabel} ${collected ? '已拿' : '取消'} ${deltaLabel} 翼`
      : `${namesLabel} ${collected ? '各' : '取消各'}${deltaLabel} 翼`

    pushHistory(collected ? 'run' : 'adjust', label, snapshot, {
      accountIds: affectedAccounts.map(item => item.id),
      accountNames: affectedAccounts.map(item => item.name),
      detail: formatMapSummary([childId])
    })
    commit()
    return {
      changedAccountIds: affectedAccounts.map(item => item.id),
      deltas,
      totalDelta
    }
  }

  /**
   * 多号或单号按大地图整图收齐或取消：
   * 每个号只变更自身尚未同步的小图，合并成一条操作记录便于一键撤销。
   */
  function setAccountsGroupState (
    accountIds: string[],
    groupId: string,
    collected: boolean
  ): SkyWingBatchChangeResult {
    const group = SKY_MAP_GROUPS.find(item => item.id === groupId)
    if (!group || accountIds.length === 0) {
      return { changedAccountIds: [], deltas: {}, totalDelta: 0 }
    }

    const groupChildIds = group.children.map(child => child.id)
    const targetIdSet = new Set(accountIds)
    const snapshot = cloneAccounts()
    const affectedAccounts: { id: string, name: string, delta: number }[] = []
    const deltas: Record<string, number> = {}
    let totalDelta = 0
    const now = Date.now()

    const nextAccounts = accounts.value.map(account => {
      if (!targetIdSet.has(account.id)) return account
      const result = applySkyMapChildChange(account.collectedChildIds, groupChildIds, collected)
      if (result.changedIds.length === 0) return account
      totalDelta += result.deltaWings
      deltas[account.id] = result.deltaWings
      affectedAccounts.push({ id: account.id, name: account.name, delta: result.deltaWings })
      return {
        ...account,
        collectedChildIds: result.nextIds,
        updatedAt: now
      }
    })

    if (affectedAccounts.length === 0) {
      return { changedAccountIds: [], deltas: {}, totalDelta: 0 }
    }

    accounts.value = nextAccounts
    const namesLabel = affectedAccounts.map(item => item.name).join('、')
    const detail = affectedAccounts
      .map(item => `${item.name} ${item.delta > 0 ? '+' : ''}${item.delta}`)
      .join(' · ')
    const label = `${namesLabel} ${collected ? '整图收齐' : '取消整图'} ${group.name}`

    pushHistory(collected ? 'run' : 'adjust', label, snapshot, {
      accountIds: affectedAccounts.map(item => item.id),
      accountNames: affectedAccounts.map(item => item.name),
      detail
    })
    commit()
    return {
      changedAccountIds: affectedAccounts.map(item => item.id),
      deltas,
      totalDelta
    }
  }

  /** 献祭重置：回到基础翼，清空本轮已跑记录，可顺手更新基础翼。 */
  function resetRound (accountIds: string[], nextBaseWings?: Record<string, number>) {
    if (accountIds.length === 0) return
    const snapshot = cloneAccounts()
    const affectedAccounts: { id: string, name: string, baseWings: number }[] = []

    accounts.value = accounts.value.map(account => {
      if (!accountIds.includes(account.id)) return account
      const baseWings = nextBaseWings?.[account.id]
      const normalizedBase = baseWings === undefined ? account.baseWings : normalizeBaseWings(baseWings)
      affectedAccounts.push({ id: account.id, name: account.name, baseWings: normalizedBase })
      return {
        ...account,
        baseWings: normalizedBase,
        collectedChildIds: [],
        updatedAt: Date.now()
      }
    })

    if (affectedAccounts.length === 0) return

    const namesLabel = affectedAccounts.map(item => item.name).join('、')
    const detail = affectedAccounts.map(item => `${item.name} 基础 ${item.baseWings} 翼`).join(' · ')
    pushHistory('reset', `${namesLabel} 献祭重置`, snapshot, {
      accountIds: affectedAccounts.map(item => item.id),
      accountNames: affectedAccounts.map(item => item.name),
      detail
    })
    commit()
  }

  /** 按账号过滤操作记录，兼容早期没有记录 accountIds 的旧数据。 */
  function getAccountHistory (accountId: string) {
    const account = getAccount(accountId)
    return history.value.filter(entry => {
      if (entry.accountIds && entry.accountIds.length > 0) {
        return entry.accountIds.includes(accountId)
      }
      if (account && entry.label.includes(account.name)) return true
      return entry.accounts.length === 1 && entry.accounts[0]?.id === accountId
    })
  }

  function canUndoHistory (entryId: string) {
    return history.value.some(entry => entry.id === entryId)
  }

  /** 返回某条记录之前（更新的）条目数量，用于撤销时提示是否会一并回滚后续记录。 */
  function getNewerHistoryCount (entryId: string) {
    const index = history.value.findIndex(item => item.id === entryId)
    return index > 0 ? index : 0
  }

  /** 撤销一条历史：将账号恢复成该条记录之前的快照，并一并移除该条及更新的记录以保持时间线一致。 */
  function undoHistory (entryId: string) {
    const index = history.value.findIndex(item => item.id === entryId)
    if (index < 0) return
    const entry = history.value[index]
    accounts.value = entry.accounts.map(account => ({
      ...account,
      collectedChildIds: [...account.collectedChildIds],
      updatedAt: Date.now()
    }))
    history.value = history.value.slice(index + 1)
    commit()
  }

  function getMissingChildIds (accountId: string) {
    const account = getAccount(accountId)
    if (!account) return []
    const collected = new Set(account.collectedChildIds)
    return SKY_MAP_GROUPS.flatMap(group => group.children)
      .filter(child => !collected.has(child.id))
      .map(child => child.id)
  }

  function getRoundProgress (accountId: string) {
    const account = getAccount(accountId)
    if (!account) return 0
    return Math.min(SKY_WINGS_ROUND_CAPACITY, sumSkyMapChildWings(account.collectedChildIds))
  }

  return {
    accounts,
    history,
    storageMode,
    isCloudMode,
    cloudVersion,
    lastUpdatedBy,
    cloudUpdatedAt,
    isLoading,
    isSyncing,
    isResolvingMigration,
    hasUnsavedChanges,
    syncError,
    pendingLocalMigration,
    hasAccounts,
    accountViews,
    syncWithCloud,
    resolveLocalMigration,
    retryCloudSync,
    addAccount,
    updateAccount,
    adjustBaseWings,
    removeAccount,
    toggleAccountChild,
    toggleAccountGroup,
    setAccountsChildState,
    setAccountsGroupState,
    resetRound,
    undoHistory,
    canUndoHistory,
    getNewerHistoryCount,
    getAccount,
    getAccountHistory,
    getMissingChildIds,
    getRoundProgress
  }
})
