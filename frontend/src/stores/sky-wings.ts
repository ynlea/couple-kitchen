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

/** 单个光遇账号的本地状态。第一期只存本地，不接后端、不做云同步。 */
export interface SkyWingAccount {
  id: string
  name: string
  /** 永久翼，用于推导基础翼。 */
  permanentWings: number
  /** 基础翼 = 永久翼 + 重生门 1 翼，也允许手动改。 */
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
  /** 撤销需要把账号恢复到变更前的快照。 */
  accounts: SkyWingAccount[]
}

interface SkyWingsSnapshot {
  accounts: SkyWingAccount[]
  history: SkyWingHistoryEntry[]
}

const HISTORY_LIMIT = 60

function createId (prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function normalizeWings (value: unknown, fallback: number) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(0, Math.round(parsed))
}

function normalizeAccount (value: unknown): SkyWingAccount | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<SkyWingAccount>
  if (typeof raw.id !== 'string' || !raw.id) return null

  const permanentWings = normalizeWings(raw.permanentWings, 0)
  const baseWings = normalizeWings(raw.baseWings, permanentWings + SKY_WINGS_REBIRTH_WING)
  // 只保留当前地图表里存在的 id，避免旧数据带进不认识的键。
  const collectedChildIds = Array.isArray(raw.collectedChildIds)
    ? raw.collectedChildIds.filter((childId): childId is string => typeof childId === 'string' && Boolean(findSkyMapChild(childId)))
    : []
  const createdAt = Number(raw.createdAt)

  return {
    id: raw.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '未命名',
    permanentWings,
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

  return {
    id: raw.id,
    kind,
    label: typeof raw.label === 'string' ? raw.label : '',
    createdAt: Number(raw.createdAt) || Date.now(),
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
    const accounts = Array.isArray(raw.accounts)
      ? raw.accounts.map(normalizeAccount).filter((account): account is SkyWingAccount => account !== null)
      : []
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

  const totalWings = computed(() => accountViews.value.reduce((sum, view) => sum + view.currentWings, 0))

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

  function pushHistory (kind: SkyWingHistoryKind, label: string, snapshot: SkyWingAccount[]) {
    history.value = [
      {
        id: createId('history'),
        kind,
        label,
        createdAt: Date.now(),
        accounts: snapshot
      },
      ...history.value
    ].slice(0, HISTORY_LIMIT)
  }

  function getAccount (accountId: string) {
    return accounts.value.find(account => account.id === accountId)
  }

  function addAccount (payload: { name: string, permanentWings: number, baseWings?: number }) {
    const permanentWings = normalizeWings(payload.permanentWings, 0)
    const baseWings = payload.baseWings === undefined
      ? permanentWings + SKY_WINGS_REBIRTH_WING
      : normalizeWings(payload.baseWings, permanentWings + SKY_WINGS_REBIRTH_WING)
    const now = Date.now()
    accounts.value = [
      ...accounts.value,
      {
        id: createId('account'),
        name: payload.name.trim() || `号 ${accounts.value.length + 1}`,
        permanentWings,
        baseWings,
        collectedChildIds: [],
        createdAt: now,
        updatedAt: now
      }
    ]
    commit()
  }

  function updateAccount (accountId: string, payload: { name: string, permanentWings: number, baseWings?: number }) {
    const account = getAccount(accountId)
    if (!account) return
    const permanentWings = normalizeWings(payload.permanentWings, account.permanentWings)
    account.name = payload.name.trim() || account.name
    account.permanentWings = permanentWings
    account.baseWings = payload.baseWings === undefined ? permanentWings + SKY_WINGS_REBIRTH_WING : normalizeWings(payload.baseWings, permanentWings + SKY_WINGS_REBIRTH_WING)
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
    const validChildIds = childIds.filter(childId => Boolean(findSkyMapChild(childId)))
    if (validChildIds.length === 0 || accountIds.length === 0) return 0

    const snapshot = cloneAccounts()
    let changedAccounts = 0

    accounts.value = accounts.value.map(account => {
      if (!accountIds.includes(account.id)) return account
      const known = new Set(account.collectedChildIds)
      const additions = validChildIds.filter(childId => !known.has(childId))
      if (additions.length === 0) return account
      changedAccounts += 1
      return {
        ...account,
        collectedChildIds: [...account.collectedChildIds, ...additions],
        updatedAt: Date.now()
      }
    })

    if (changedAccounts === 0) return 0

    const addedWings = sumSkyMapChildWings(validChildIds)
    pushHistory('run', `记一笔 +${addedWings} 翼`, snapshot)
    commit()
    return addedWings
  }

  /** 被冥龙撞掉翼之类的手动微调，允许负数。 */
  function adjustWings (accountId: string, delta: number) {
    const account = getAccount(accountId)
    if (!account || !Number.isFinite(delta) || delta === 0) return
    const snapshot = cloneAccounts()
    // 用基础翼加减小值来记录调整，收集记录保持不变。
    const currentWings = account.baseWings + sumSkyMapChildWings(account.collectedChildIds)
    const nextWings = Math.max(0, currentWings + Math.round(delta))
    account.baseWings = Math.max(0, account.baseWings + (nextWings - currentWings))
    account.updatedAt = Date.now()
    pushHistory('adjust', `${account.name} ${delta > 0 ? `+${delta}` : delta} 翼`, snapshot)
    commit()
  }

  /** 献祭重置：回到基础翼，清空本轮已跑记录，可顺手更新基础翼。 */
  function resetRound (accountIds: string[], nextBaseWings?: Record<string, number>) {
    if (accountIds.length === 0) return
    const snapshot = cloneAccounts()
    let changed = false

    accounts.value = accounts.value.map(account => {
      if (!accountIds.includes(account.id)) return account
      changed = true
      const baseWings = nextBaseWings?.[account.id]
      return {
        ...account,
        baseWings: baseWings === undefined ? account.baseWings : normalizeWings(baseWings, account.baseWings),
        collectedChildIds: [],
        updatedAt: Date.now()
      }
    })

    if (!changed) return

    pushHistory('reset', accountIds.length > 1 ? `献祭重置（${accountIds.length} 个号）` : '献祭重置', snapshot)
    commit()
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
    totalWings,
    addAccount,
    updateAccount,
    removeAccount,
    recordRun,
    adjustWings,
    resetRound,
    undoHistory,
    canUndoHistory,
    getAccount,
    getMissingChildIds,
    getRoundProgress
  }
})
