import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  SKY_MAP_GROUPS,
  SKY_WINGS_REBIRTH_WING,
  SKY_WINGS_ROUND_CAPACITY,
  SKY_WINGS_STORAGE_KEY,
  findSkyMapChild,
  sumSkyMapChildWings
} from '../constants/sky-wings'

/**
 * 单个光遇账号的本地状态。第一期只存本地，不接后端、不做云同步。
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

interface SkyWingsSnapshot {
  accounts: SkyWingAccount[]
  history: SkyWingHistoryEntry[]
}

const HISTORY_LIMIT = 60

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

  // 只保留当前地图表里存在的 id，避免旧数据带进不认识的键。
  const collectedChildIds = Array.isArray(raw.collectedChildIds)
    ? raw.collectedChildIds.filter((childId): childId is string => typeof childId === 'string' && Boolean(findSkyMapChild(childId)))
    : []
  const createdAt = Number(raw.createdAt)

  return {
    id: raw.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '未命名',
    baseWings,
    collectedChildIds: Array.from(new Set(collectedChildIds)),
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

function readStoredSnapshot (): SkyWingsSnapshot {
  try {
    const stored = Taro.getStorageSync(SKY_WINGS_STORAGE_KEY) as unknown
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return { accounts: [], history: [] }
    }

    const raw = stored as Partial<SkyWingsSnapshot>
    const seenIds = new Set<string>()
    const accounts = (Array.isArray(raw.accounts) ? raw.accounts : [])
      .map(normalizeAccount)
      .filter((account): account is SkyWingAccount => {
        if (account === null || seenIds.has(account.id)) return false
        seenIds.add(account.id)
        return true
      })
    const history = Array.isArray(raw.history)
      ? raw.history.map(normalizeHistoryEntry).filter((entry): entry is SkyWingHistoryEntry => entry !== null)
      : []

    return { accounts, history: history.slice(0, HISTORY_LIMIT) }
  } catch (error) {
    console.warn('Failed to read sky wings storage.', error)
    return { accounts: [], history: [] }
  }
}

export const useSkyWingsStore = defineStore('sky-wings', () => {
  const initial = readStoredSnapshot()
  const accounts = ref<SkyWingAccount[]>(initial.accounts)
  const history = ref<SkyWingHistoryEntry[]>(initial.history)

  const hasAccounts = computed(() => accounts.value.length > 0)

  /** 每个账号的当前翼数与本轮进度，页面直接消费。 */
  const accountViews = computed(() => accounts.value.map(account => {
    const collectedWings = sumSkyMapChildWings(account.collectedChildIds)
    return {
      account,
      currentWings: account.baseWings + collectedWings,
      collectedWings,
      collectedCount: account.collectedChildIds.length,
      collectedChildIds: new Set(account.collectedChildIds)
    }
  }))

  function persist (snapshot: SkyWingsSnapshot) {
    try {
      Taro.setStorageSync(SKY_WINGS_STORAGE_KEY, snapshot)
    } catch (error) {
      console.warn('Failed to write sky wings storage.', error)
    }
  }

  function commit () {
    persist({ accounts: accounts.value, history: history.value.slice(0, HISTORY_LIMIT) })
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

  function removeAccount (accountId: string) {
    accounts.value = accounts.value.filter(account => account.id !== accountId)
    commit()
  }

  /**
   * 记一笔：给选中的账号批量登记本次跑过的小图。
   * 已经跑过的号只补没跑过的部分，不会重复加分。
   */
  function recordRun (accountIds: string[], childIds: string[]) {
    const validChildIds = Array.from(new Set(childIds.filter(childId => Boolean(findSkyMapChild(childId)))))
    if (validChildIds.length === 0 || accountIds.length === 0) return 0

    const snapshot = cloneAccounts()
    const affectedAccounts: { id: string, name: string, delta: number }[] = []
    const addedChildIds = new Set<string>()
    let addedWings = 0

    accounts.value = accounts.value.map(account => {
      if (!accountIds.includes(account.id)) return account
      const known = new Set(account.collectedChildIds)
      const additions = validChildIds.filter(childId => !known.has(childId))
      if (additions.length === 0) return account
      const delta = sumSkyMapChildWings(additions)
      addedWings += delta
      additions.forEach(id => addedChildIds.add(id))
      affectedAccounts.push({ id: account.id, name: account.name, delta })
      return {
        ...account,
        collectedChildIds: [...account.collectedChildIds, ...additions],
        updatedAt: Date.now()
      }
    })

    if (affectedAccounts.length === 0) return 0

    const namesLabel = affectedAccounts.map(item => item.name).join('、')
    const mapDetail = formatMapSummary(Array.from(addedChildIds))
    const detail = affectedAccounts.length > 1
      ? `${affectedAccounts.map(item => `${item.name} +${item.delta}`).join(' · ')}（${mapDetail}）`
      : mapDetail

    pushHistory('run', `${namesLabel} 记一笔 +${addedWings} 翼`, snapshot, {
      accountIds: affectedAccounts.map(item => item.id),
      accountNames: affectedAccounts.map(item => item.name),
      detail
    })
    commit()
    return addedWings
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

  /** 撤销一条历史：把账号恢复成那条记录之前的快照。 */
  function undoHistory (entryId: string) {
    const entry = history.value.find(item => item.id === entryId)
    if (!entry) return
    accounts.value = entry.accounts.map(account => ({
      ...account,
      collectedChildIds: [...account.collectedChildIds],
      updatedAt: Date.now()
    }))
    history.value = history.value.filter(item => item.id !== entryId)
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
    hasAccounts,
    accountViews,
    addAccount,
    updateAccount,
    removeAccount,
    recordRun,
    resetRound,
    undoHistory,
    canUndoHistory,
    getAccount,
    getAccountHistory,
    getMissingChildIds,
    getRoundProgress
  }
})
