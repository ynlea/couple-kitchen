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
      /** 永久翼只是展示用的推导值，不作为存储来源。 */
      permanentWings: Math.max(0, account.baseWings - SKY_WINGS_REBIRTH_WING),
      currentWings: account.baseWings + collectedWings,
      collectedWings,
      collectedCount: account.collectedChildIds.length,
      collectedChildIds: new Set(account.collectedChildIds)
    }
  }))

  /**
   * 顶部统计：各号基础翼不同，当前翼相加没有意义，
   * 这里只统计本轮已加的翼数（collectedWings 之和）和跑满的号数。
   */
  const overview = computed(() => {
    const views = accountViews.value
    return {
      accountCount: views.length,
      fullCount: views.filter(view => view.collectedWings >= SKY_WINGS_ROUND_CAPACITY).length,
      totalCollectedWings: views.reduce((sum, view) => sum + view.collectedWings, 0)
    }
  })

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
    let changedAccounts = 0
    let addedWings = 0

    accounts.value = accounts.value.map(account => {
      if (!accountIds.includes(account.id)) return account
      const known = new Set(account.collectedChildIds)
      const additions = validChildIds.filter(childId => !known.has(childId))
      if (additions.length === 0) return account
      changedAccounts += 1
      addedWings += sumSkyMapChildWings(additions)
      return {
        ...account,
        collectedChildIds: [...account.collectedChildIds, ...additions],
        updatedAt: Date.now()
      }
    })

    if (changedAccounts === 0) return 0

    pushHistory('run', `记一笔 +${addedWings} 翼`, snapshot)
    commit()
    return addedWings
  }

  /** 被冥龙撞掉翼之类的手动微调，允许负数。 */
  function adjustWings (accountId: string, delta: number) {
    const account = getAccount(accountId)
    if (!account || !Number.isFinite(delta) || delta === 0) return
    const snapshot = cloneAccounts()
    const currentWings = account.baseWings + sumSkyMapChildWings(account.collectedChildIds)
    const nextWings = Math.max(0, currentWings + Math.round(delta))
    // 微调落在基础翼上，收集记录保持不变。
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
        baseWings: baseWings === undefined ? account.baseWings : normalizeBaseWings(baseWings),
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
    overview,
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
