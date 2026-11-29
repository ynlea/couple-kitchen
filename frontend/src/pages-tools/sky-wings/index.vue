<template>
  <page-shell show-back back-title="光遇光翼" :back-fallback-url="DISCOVER_ROUTE" :scrollable="false">
    <template #headerAction>
      <button class="sw-header-add" aria-label="添加账号" @tap="openAccountForm()">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>

    <view class="sky-page">
      <scroll-view scroll-y class="sky-body">
        <!-- 多账号小结：各个号基础翼不同，所以只看本轮已加的翼数 -->
        <view v-if="store.hasAccounts" class="sky-hero journal-card">
          <view class="washi-strip" />
          <view class="sky-hero__body">
            <text class="sky-hero__title">
              {{ store.overview.accountCount }} 个号 · 跑满 {{ store.overview.fullCount }} 个 · 本轮合计已加
              {{ store.overview.totalCollectedWings }} 翼
            </text>
            <text class="sky-hero__desc">本轮可加 {{ SKY_WINGS_ROUND_CAPACITY }} 翼/号 · 数据只存本机</text>
          </view>
          <view class="sky-hero__mini">
            <view v-for="view in store.accountViews" :key="view.account.id" class="sky-mini">
              <view class="sky-mini__head">
                <text class="sky-mini__name">{{ view.account.name }}</text>
                <text class="sky-mini__num">{{ view.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }}</text>
              </view>
              <view class="sky-mini__bar">
                <view class="sky-mini__bar-fill" :style="{ width: `${roundPercent(view.collectedWings)}%` }" />
              </view>
            </view>
          </view>
          <button class="sky-hero__reset" @tap="confirmResetAll">全部献祭重置</button>
        </view>

        <view v-if="!store.hasAccounts" class="sky-empty journal-card">
          <line-icon name="star" size="84rpx" />
          <text class="sky-empty__title">先添加一个光遇号</text>
          <text class="sky-empty__desc">填好基础翼后，点卡片就能记这一轮跑了哪些图。</text>
          <button class="sky-btn sky-btn--primary" @tap="openAccountForm()">添加账号</button>
        </view>

        <!-- 小卡片：只看关键数字，点开进详情 -->
        <view
          v-for="view in store.accountViews"
          :key="view.account.id"
          class="sky-card journal-card"
          @tap="openAccountDetail(view.account.id)"
        >
          <view class="washi-strip" />
          <view class="sky-card__head">
            <view class="sky-card__title-wrap">
              <text class="sky-card__name">{{ view.account.name }}</text>
              <text class="sky-card__meta">基础 {{ view.account.baseWings }} 翼 · 永久 {{ view.permanentWings }} 翼</text>
            </view>
            <text class="sky-card__wings">{{ view.currentWings }}<text class="sky-card__wings-unit">翼</text></text>
          </view>

          <view class="sky-card__progress">
            <text class="sky-card__progress-text">本轮已跑 {{ view.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
            <view class="sky-card__bar">
              <view class="sky-card__bar-fill" :style="{ width: `${roundPercent(view.collectedWings)}%` }" />
            </view>
          </view>

          <text :class="['sky-card__missing', { 'sky-card__missing--done': missingCount(view.account.id) === 0 }]">
            {{ missingSummary(view.account.id) }}
          </text>
        </view>

        <view v-if="store.history.length > 0" class="sky-history journal-card">
          <view class="washi-strip" />
          <text class="sky-history__title">操作记录</text>
          <view v-for="entry in store.history" :key="entry.id" class="sky-history__row">
            <view class="sky-history__body">
              <text class="sky-history__label">{{ entry.label }}</text>
              <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
            </view>
            <button class="sky-history__undo" @tap.stop="undoHistory(entry.id)">撤销</button>
          </view>
        </view>
      </scroll-view>

      <view v-if="store.hasAccounts" class="sky-foot">
        <button class="sky-btn sky-btn--primary sky-foot__record" @tap="openRecordSheet">记一笔</button>
      </view>
    </view>

    <template #floating>
      <view v-if="sheet" class="sky-overlay" @tap="closeSheet">
        <view class="sky-sheet journal-card" @tap.stop>
          <view class="washi-strip" />
          <view class="sky-sheet__close" @tap.stop="closeSheet">
            <line-icon name="close" size="54rpx" />
          </view>

          <!-- 账号详情 -->
          <template v-if="sheet === 'detail' && detailView">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">{{ detailView.account.name }}</text>
            </view>
            <view class="sky-sheet__scroll">
              <view class="sky-detail">
                <view class="sky-detail__stats">
                  <view class="sky-detail__stat">
                    <text class="sky-detail__num">{{ detailView.currentWings }}</text>
                    <text class="sky-detail__label">当前翼</text>
                  </view>
                  <view class="sky-detail__stat">
                    <text class="sky-detail__num">{{ detailView.account.baseWings }}</text>
                    <text class="sky-detail__label">基础翼</text>
                  </view>
                  <view class="sky-detail__stat">
                    <text class="sky-detail__num">{{ detailView.permanentWings }}</text>
                    <text class="sky-detail__label">永久翼</text>
                  </view>
                </view>

                <view class="sky-detail__row">
                  <text class="sky-detail__row-label">本轮已跑</text>
                  <text class="sky-detail__row-value">{{ detailView.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼 · 共 {{ detailView.collectedCount }} 张图</text>
                </view>
                <view class="sky-card__bar">
                  <view class="sky-card__bar-fill" :style="{ width: `${roundPercent(detailView.collectedWings)}%` }" />
                </view>

                <view class="sky-adjust">
                  <button class="sky-adjust__btn" @tap="submitAdjust(-1)">-1 翼</button>
                  <text class="sky-adjust__value">{{ detailView.currentWings }} 翼</text>
                  <button class="sky-adjust__btn" @tap="submitAdjust(1)">+1 翼</button>
                </view>
                <text class="sky-sheet__hint">被冥龙撞掉翼时先减掉，保证工具里的数跟游戏一致。</text>

                <text class="sky-detail__section">已跑的图</text>
                <text v-if="collectedGroups.length === 0" class="sky-detail__empty">这一轮还没记过图</text>
                <view v-for="group in collectedGroups" :key="group.name" class="sky-detail__group">
                  <text class="sky-detail__group-name">{{ group.name }}</text>
                  <text class="sky-detail__group-body">{{ group.text }}</text>
                </view>

                <text class="sky-detail__section">没跑的图</text>
                <text v-if="missingGroups.length === 0" class="sky-detail__empty sky-detail__empty--done">全部跑完了</text>
                <view v-for="group in missingGroups" :key="group.name" class="sky-detail__group">
                  <text class="sky-detail__group-name">{{ group.name }}</text>
                  <text class="sky-detail__group-body">{{ group.text }}</text>
                </view>

                <text class="sky-detail__section">该账号的操作记录</text>
                <text v-if="accountHistory.length === 0" class="sky-detail__empty">还没有操作记录</text>
                <view v-for="entry in accountHistory" :key="entry.id" class="sky-history__row">
                  <view class="sky-history__body">
                    <text class="sky-history__label">{{ entry.label }}</text>
                    <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="sky-detail__actions">
              <button class="sky-chip" @tap="openAccountForm(detailView.account.id)">编辑</button>
              <button class="sky-chip" @tap="openReconcileSheet(detailView.account.id)">对账</button>
              <button class="sky-chip" @tap="confirmResetAccount(detailView.account.id)">献祭重置</button>
              <button class="sky-chip sky-chip--muted" @tap="confirmRemoveAccount(detailView.account.id)">删除</button>
            </view>
          </template>

          <!-- 添加 / 编辑账号 -->
          <template v-else-if="sheet === 'account'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">{{ editingAccountId ? '编辑账号' : '添加账号' }}</text>
            </view>
            <view class="sky-sheet__scroll">
              <view class="sky-field">
                <text class="sky-field__label">备注名</text>
                <input v-model="accountForm.name" class="sky-field__input" maxlength="20" placeholder="例如 大号 / 小号" />
              </view>
              <view class="sky-field">
                <text class="sky-field__label">基础翼数</text>
                <input v-model="accountForm.baseWings" class="sky-field__input" type="number" placeholder="例如 128" />
              </view>
              <text class="sky-sheet__hint">已包含永久翼 + 重生门 1 翼，直接填游戏里献祭后回到重生之路时的翼数。</text>
              <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
            </view>
            <button class="sky-sheet__submit" @tap="submitAccountForm">保存</button>
          </template>

          <!-- 记一笔 -->
          <template v-else-if="sheet === 'record'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">记一笔</text>
            </view>

            <text class="sky-field__label">这次是哪几个号跑的</text>
            <view class="sky-account-picks">
              <view
                v-for="view in store.accountViews"
                :key="view.account.id"
                :class="['sky-account-pick', { 'sky-account-pick--active': recordForm.accountIds.includes(view.account.id) }]"
                @tap="toggleRecordAccount(view.account.id)"
              >
                <text class="sky-account-pick__name">{{ view.account.name }}</text>
                <text class="sky-account-pick__hint">{{ view.currentWings }} → {{ previewWings(view, view.account.id) }}</text>
              </view>
            </view>

            <scroll-view scroll-y class="sky-map-scroll">
              <view v-for="group in SKY_MAP_GROUPS" :key="group.id" class="sky-map-group">
                <view class="sky-map-group__head">
                  <text class="sky-map-group__name">{{ group.name }}</text>
                  <text class="sky-map-group__wings">{{ group.wings }} 翼</text>
                  <view class="sky-map-group__toggle" @tap="toggleGroupAll(group.id)">
                    <text>{{ isGroupFullyPicked(group) ? '取消本组' : '全选本组' }}</text>
                  </view>
                </view>
                <view class="sky-map-group__children">
                  <view
                    v-for="child in group.children"
                    :key="child.id"
                    :class="['sky-map-pick', { 'sky-map-pick--active': isChildPicked(child.id) }]"
                    @tap="toggleChild(child.id)"
                  >
                    <text class="sky-map-pick__name">{{ child.name }}</text>
                    <text class="sky-map-pick__wings">{{ child.wings }}</text>
                    <text v-if="isChildPicked(child.id) && isChildAlreadyRun(child.id)" class="sky-map-pick__done">已跑</text>
                  </view>
                </view>
              </view>
            </scroll-view>

            <view class="sky-sheet__summary">
              <text class="sky-sheet__summary-title">本次共加 {{ pickedWings }} 翼</text>
              <text v-for="line in recordPreviewLines" :key="line" class="sky-sheet__summary-line">{{ line }}</text>
            </view>
            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
            <button class="sky-sheet__submit" :disabled="pickedChildIds.length === 0 || recordForm.accountIds.length === 0" @tap="submitRecord">
              确认加分
            </button>
          </template>

          <!-- 对账 -->
          <template v-else-if="sheet === 'reconcile' && reconcileAccount">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">对账 · {{ reconcileAccount.name }}</text>
            </view>
            <view class="sky-sheet__scroll">
              <view class="sky-reconcile">
                <text class="sky-reconcile__row">工具算的：{{ reconcileToolWings }} 翼</text>
                <text class="sky-reconcile__row">本轮进度：{{ reconcileCollectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
                <view class="sky-field">
                  <text class="sky-field__label">游戏里实际显示</text>
                  <input v-model="reconcileForm.actualWings" class="sky-field__input" type="number" placeholder="例如 186" />
                </view>
                <text :class="['sky-reconcile__diff', { 'sky-reconcile__diff--ok': reconcileDiff === 0 }]">
                  {{ reconcileDiffText }}
                </text>
              </view>
            </view>
            <button class="sky-sheet__submit" @tap="closeSheet">知道了</button>
          </template>

          <!-- 献祭重置 -->
          <template v-else-if="sheet === 'reset'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">献祭重置</text>
            </view>
            <view class="sky-sheet__scroll">
              <text class="sky-sheet__hint">重置后账号回到基础翼，本轮已跑记录清空；历史记录里还能撤销。</text>
              <view v-for="account in resetAccounts" :key="account.id" class="sky-field">
                <text class="sky-field__label">{{ account.name }} 的新基础翼</text>
                <input
                  :value="String(resetForm.baseWings[account.id] ?? account.baseWings)"
                  class="sky-field__input"
                  type="number"
                  @input="updateResetBase(account.id, $event)"
                />
              </view>
            </view>
            <button class="sky-sheet__submit" @tap="submitReset">确认重置</button>
          </template>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import {
  SKY_MAP_GROUPS,
  SKY_WINGS_ROUND_CAPACITY,
  sumSkyMapChildWings
} from '../../constants/sky-wings'
import type { SkyMapGroup } from '../../constants/sky-wings'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { SkyWingAccount, SkyWingHistoryEntry } from '../../stores/sky-wings'
import { useThemeStore } from '../../stores/theme'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type SheetName = 'detail' | 'account' | 'record' | 'reconcile' | 'reset' | null

const store = useSkyWingsStore()
const themeStore = useThemeStore()

const sheet = ref<SheetName>(null)
const sheetError = ref('')

// 账号详情
const detailAccountId = ref<string | null>(null)

const editingAccountId = ref<string | null>(null)
const accountForm = reactive({
  name: '',
  baseWings: ''
})

// 记一笔
const recordForm = reactive({
  accountIds: [] as string[]
})
const pickedChildIds = ref<string[]>([])

// 对账
const reconcileAccountId = ref<string | null>(null)
const reconcileForm = reactive({ actualWings: '' })

const detailView = computed(() => {
  if (!detailAccountId.value) return null
  return store.accountViews.find(item => item.account.id === detailAccountId.value) ?? null
})

/** 详情里只列这个号自己的操作记录。 */
const accountHistory = computed<SkyWingHistoryEntry[]>(() => {
  const account = detailView.value?.account
  if (!account) return []
  return store.history.filter(entry => entry.label.includes(account.name))
})

const collectedGroups = computed(() => {
  const account = detailView.value?.account
  if (!account) return []
  const collected = new Set(account.collectedChildIds)
  return SKY_MAP_GROUPS.reduce<{ name: string, text: string }[]>((groups, group) => {
    const picked = group.children.filter(child => collected.has(child.id))
    if (picked.length > 0) {
      groups.push({
        name: group.name,
        text: picked.map(child => `${child.name} ${child.wings}`).join(' / ')
      })
    }
    return groups
  }, [])
})

const missingGroups = computed(() => {
  if (!detailAccountId.value) return []
  const missing = new Set(store.getMissingChildIds(detailAccountId.value))
  return SKY_MAP_GROUPS.reduce<{ name: string, text: string }[]>((groups, group) => {
    const absent = group.children.filter(child => missing.has(child.id))
    if (absent.length > 0) {
      groups.push({
        name: group.name,
        text: absent.map(child => `${child.name} ${child.wings}`).join(' / ')
      })
    }
    return groups
  }, [])
})

const reconcileAccount = computed<SkyWingAccount | null>(() => {
  if (!reconcileAccountId.value) return null
  return store.getAccount(reconcileAccountId.value) ?? null
})

const reconcileToolWings = computed(() => {
  const view = store.accountViews.find(item => item.account.id === reconcileAccountId.value)
  return view?.currentWings ?? 0
})

const reconcileCollectedWings = computed(() => {
  const view = store.accountViews.find(item => item.account.id === reconcileAccountId.value)
  return view?.collectedWings ?? 0
})

const reconcileDiff = computed(() => {
  if (String(reconcileForm.actualWings).trim() === '') return null
  const actual = Number(reconcileForm.actualWings)
  if (!Number.isFinite(actual)) return null
  return reconcileToolWings.value - Math.round(actual)
})

const reconcileDiffText = computed(() => {
  if (reconcileDiff.value === null) return '填上游戏里的数，这里显示差值'
  if (reconcileDiff.value === 0) return '对上了，没有差异'
  if (reconcileDiff.value > 0) {
    return `工具比游戏多 ${reconcileDiff.value} 翼：可能漏记了撞掉的翼，用详情里的 ±1 微调减掉。`
  }
  return `游戏比工具多 ${Math.abs(reconcileDiff.value)} 翼：可能有图没记上，先去「记一笔」补。`
})

const resetAccounts = computed(() => {
  return resetTargetIds.value
    .map(accountId => store.getAccount(accountId))
    .filter((account): account is SkyWingAccount => Boolean(account))
})

const resetTargetIds = ref<string[]>([])
const resetForm = reactive({ baseWings: {} as Record<string, number> })

const pickedWings = computed(() => sumSkyMapChildWings(pickedChildIds.value))

/** 记一笔时每个号从多少变到多少，只算它自己还没跑过的图。 */
const recordPreviewLines = computed(() => {
  return recordForm.accountIds.map(accountId => {
    const view = store.accountViews.find(item => item.account.id === accountId)
    if (!view) return ''
    const from = view.currentWings
    const to = previewWings(view, accountId)
    const delta = to - from
    return `${view.account.name}：${from} → ${to}${delta > 0 ? `（+${delta}）` : '（无需补）'}`
  }).filter(Boolean)
})

/** 小卡片上露出的缺口摘要：先按地图报张数，再点名最主要的缺口。 */
function missingSummary (accountId: string) {
  const missingIds = store.getMissingChildIds(accountId)
  if (missingIds.length === 0) return '全部跑完了'
  const missing = new Set(missingIds)
  const leading = SKY_MAP_GROUPS
    .map(group => ({ name: group.name, names: group.children.filter(child => missing.has(child.id)).map(child => child.name) }))
    .filter(group => group.names.length > 0)
  const head = leading.slice(0, 2).map(group => `${group.name} ${group.names.join('/')}`).join(' · ')
  return `还差 ${missingIds.length} 张图：${head}${leading.length > 2 ? ' 等' : ''}`
}

function missingCount (accountId: string) {
  return store.getMissingChildIds(accountId).length
}

function previewWings (view: { account: SkyWingAccount, currentWings: number, collectedChildIds: Set<string> }, accountId: string) {
  if (!recordForm.accountIds.includes(accountId)) return view.currentWings
  const additions = pickedChildIds.value.filter(childId => !view.collectedChildIds.has(childId))
  return view.currentWings + sumSkyMapChildWings(additions)
}

function roundPercent (collectedWings: number) {
  return Math.max(0, Math.min(100, Math.round((collectedWings / SKY_WINGS_ROUND_CAPACITY) * 100)))
}

function openAccountDetail (accountId: string) {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  detailAccountId.value = accountId
  sheet.value = 'detail'
}

function openAccountForm (accountId?: string) {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  editingAccountId.value = accountId ?? null
  const account = accountId ? store.getAccount(accountId) : undefined
  accountForm.name = account?.name ?? ''
  accountForm.baseWings = account ? String(account.baseWings) : ''
  sheet.value = 'account'
}

function submitAccountForm () {
  sheetError.value = ''
  const baseInput = String(accountForm.baseWings).trim()
  const baseWings = Number(baseInput)
  if (baseInput === '' || !Number.isFinite(baseWings) || baseWings < 1) {
    sheetError.value = '请填写基础翼数（至少 1 翼）'
    return
  }

  if (editingAccountId.value) {
    store.updateAccount(editingAccountId.value, { name: accountForm.name, baseWings })
  } else {
    store.addAccount({ name: accountForm.name, baseWings })
  }
  closeSheet()
  Taro.showToast({ title: '已保存', icon: 'success' })
}

function openRecordSheet () {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  recordForm.accountIds = store.accounts.map(account => account.id)
  pickedChildIds.value = []
  sheet.value = 'record'
}

function toggleRecordAccount (accountId: string) {
  recordForm.accountIds = recordForm.accountIds.includes(accountId)
    ? recordForm.accountIds.filter(id => id !== accountId)
    : [...recordForm.accountIds, accountId]
}

function isChildPicked (childId: string) {
  return pickedChildIds.value.includes(childId)
}

/** 只给所有已选号都还没跑过的图打标记，方便看出哪些会被重复补。 */
function isChildAlreadyRun (childId: string) {
  if (recordForm.accountIds.length === 0) return false
  return recordForm.accountIds.every(accountId => {
    const view = store.accountViews.find(item => item.account.id === accountId)
    return view?.collectedChildIds.has(childId) ?? false
  })
}

function toggleChild (childId: string) {
  pickedChildIds.value = isChildPicked(childId)
    ? pickedChildIds.value.filter(id => id !== childId)
    : [...pickedChildIds.value, childId]
}

function isGroupFullyPicked (group: SkyMapGroup) {
  return group.children.every(child => isChildPicked(child.id))
}

function toggleGroupAll (groupId: string) {
  const group = SKY_MAP_GROUPS.find(item => item.id === groupId)
  if (!group) return
  const groupIds = group.children.map(child => child.id)
  if (isGroupFullyPicked(group)) {
    pickedChildIds.value = pickedChildIds.value.filter(id => !groupIds.includes(id))
    return
  }
  pickedChildIds.value = Array.from(new Set([...pickedChildIds.value, ...groupIds]))
}

function submitRecord () {
  sheetError.value = ''
  if (pickedChildIds.value.length === 0) {
    sheetError.value = '先勾上这次跑过的小图'
    return
  }
  if (recordForm.accountIds.length === 0) {
    sheetError.value = '至少选一个号'
    return
  }
  const added = store.recordRun(recordForm.accountIds, pickedChildIds.value)
  closeSheet()
  Taro.showToast({
    title: added > 0 ? `已加 ${added} 翼` : '这些图都记过了',
    icon: added > 0 ? 'success' : 'none'
  })
}

function openReconcileSheet (accountId: string) {
  topUpSubscriptionsOnUserGesture()
  reconcileAccountId.value = accountId
  reconcileForm.actualWings = ''
  sheet.value = 'reconcile'
}

function submitAdjust (delta: number) {
  if (!detailAccountId.value) return
  store.adjustWings(detailAccountId.value, delta)
  Taro.showToast({ title: delta > 0 ? '+1 翼' : '-1 翼', icon: 'none' })
}

function confirmResetAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  Taro.showModal({
    title: '献祭重置',
    content: `确定重置「${account.name}」吗？会回到基础翼并清空本轮已跑记录。`,
    confirmText: '重置',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    openResetSheet([accountId])
  })
}

function confirmResetAll () {
  if (store.accounts.length === 0) return
  Taro.showModal({
    title: '全部献祭重置',
    content: `确定把 ${store.accounts.length} 个号都重置吗？会回到各自基础翼并清空本轮记录。`,
    confirmText: '全部重置',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    openResetSheet(store.accounts.map(account => account.id))
  })
}

function openResetSheet (accountIds: string[]) {
  resetTargetIds.value = accountIds
  resetForm.baseWings = {}
  accountIds.forEach(accountId => {
    const account = store.getAccount(accountId)
    if (account) resetForm.baseWings[accountId] = account.baseWings
  })
  sheet.value = 'reset'
}

function updateResetBase (accountId: string, event: { detail: { value: string } }) {
  const value = Number(event.detail.value)
  if (!Number.isFinite(value)) return
  resetForm.baseWings = { ...resetForm.baseWings, [accountId]: Math.max(0, Math.round(value)) }
}

function submitReset () {
  store.resetRound(resetTargetIds.value, resetForm.baseWings)
  closeSheet()
  Taro.showToast({ title: '已重置', icon: 'success' })
}

function confirmRemoveAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  Taro.showModal({
    title: '删除账号',
    content: `确定删除「${account.name}」吗？删除后这个号的记录就找不回来了。`,
    confirmText: '删除',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    store.removeAccount(accountId)
    closeSheet()
    Taro.showToast({ title: '已删除', icon: 'none' })
  })
}

function undoHistory (entryId: string) {
  if (!store.canUndoHistory(entryId)) return
  store.undoHistory(entryId)
  Taro.showToast({ title: '已撤销', icon: 'success' })
}

function closeSheet () {
  sheet.value = null
  sheetError.value = ''
  detailAccountId.value = null
  editingAccountId.value = null
  reconcileAccountId.value = null
  resetTargetIds.value = []
  pickedChildIds.value = []
}

function formatTime (timestamp: number) {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
</script>

<style lang="scss">
.sky-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 28rpx 32rpx 0;
  box-sizing: border-box;
}

.sky-body {
  flex: 1;
  min-height: 0;
  padding-bottom: 28rpx;
  box-sizing: border-box;
}

.sw-header-add {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 20rpx 0 12rpx;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  line-height: 1;
}

.sw-header-add::after {
  border: 0;
}

.sky-hero,
.sky-empty,
.sky-card,
.sky-history {
  position: relative;
  overflow: hidden;
}

.sky-hero {
  padding: 30rpx 28rpx;
}

.sky-hero__body {
  position: relative;
  z-index: 2;
}

.sky-hero__title {
  display: block;
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 900;
  line-height: 1.3;
}

.sky-hero__desc {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.sky-hero__mini {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 18rpx;
}

.sky-mini__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 6rpx;
}

.sky-mini__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sky-mini__num {
  flex-shrink: 0;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-mini__bar {
  height: 10rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--gray-bg);
}

.sky-mini__bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--primary);
}

.sky-hero__reset {
  position: relative;
  z-index: 2;
  height: 60rpx;
  margin: 18rpx 0 0;
  padding: 0 22rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 56rpx;
}

.sky-hero__reset::after {
  border: 0;
}

.sky-btn {
  display: flex;
  height: 72rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 25rpx;
  font-weight: 800;
  font-family: var(--font-body);
}

.sky-btn--primary {
  background: var(--primary);
  color: #fff;
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
}

.sky-btn--primary[disabled] {
  opacity: 0.7;
}

.sky-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin-top: 24rpx;
  padding: 56rpx 40rpx;
  color: var(--primary);
  text-align: center;
}

.sky-empty__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.sky-empty__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.sky-empty .sky-btn {
  width: 320rpx;
  flex: 0 0 auto;
  margin-top: 10rpx;
}

.sky-card {
  margin-top: 22rpx;
  padding: 26rpx 26rpx 22rpx;
}

.sky-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.sky-card__title-wrap {
  flex: 1;
  min-width: 0;
}

.sky-card__name {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.sky-card__meta {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__wings {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 48rpx;
  font-weight: 900;
  line-height: 1;
}

.sky-card__wings-unit {
  margin-left: 4rpx;
  font-size: 22rpx;
}

.sky-card__progress {
  position: relative;
  z-index: 2;
  margin-top: 16rpx;
}

.sky-card__progress-text {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__bar {
  height: 12rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--gray-bg);
}

.sky-card__bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--primary);
}

.sky-card__missing {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 14rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
}

.sky-card__missing--done {
  color: var(--green);
  font-weight: 700;
}

.sky-foot {
  flex-shrink: 0;
  padding: 16rpx 0 calc(20rpx + env(safe-area-inset-bottom));
  background: var(--bg);
}

.sky-foot__record {
  height: 88rpx;
  font-size: 28rpx;
}

.sky-history {
  margin-top: 24rpx;
  margin-bottom: 8rpx;
  padding: 26rpx;
}

.sky-history__title {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 800;
}

.sky-history__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 14rpx 0;
  border-bottom: 2rpx dashed var(--border);
}

.sky-history__body {
  flex: 1;
  min-width: 0;
}

.sky-history__label {
  display: block;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-history__time {
  display: block;
  margin-top: 4rpx;
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-history__undo {
  flex-shrink: 0;
  height: 54rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx 20rpx 20rpx 10rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 50rpx;
}

.sky-history__undo::after {
  border: 0;
}

.sky-overlay {
  position: fixed;
  inset: 0;
  z-index: 130;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--overlay-strong);
}

.sky-sheet {
  position: relative;
  display: flex;
  max-height: 86vh;
  width: 100%;
  flex-direction: column;
  box-sizing: border-box;
  padding: 34rpx 32rpx calc(30rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
}

.sky-sheet__head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  margin-bottom: 22rpx;
  padding-right: 92rpx;
}

.sky-sheet__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.sky-sheet__close {
  position: absolute;
  top: 8rpx;
  right: 12rpx;
  z-index: 10;
  display: flex;
  width: 92rpx;
  height: 92rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.sky-sheet__scroll {
  position: relative;
  z-index: 2;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.sky-sheet__hint,
.sky-sheet__error {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 16rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.sky-sheet__error {
  color: var(--danger);
}

.sky-sheet__submit {
  position: relative;
  z-index: 2;
  display: flex;
  width: 100%;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin-top: 20rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx 30rpx 30rpx 18rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
}

.sky-sheet__submit[disabled] {
  opacity: 0.6;
}

.sky-field {
  position: relative;
  z-index: 2;
  margin-bottom: 16rpx;
}

.sky-field__label {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 8rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-field__input {
  width: 100%;
  height: 78rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.sky-detail__stats {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.sky-detail__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  padding: 16rpx 8rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--paper-warm);
}

.sky-detail__num {
  color: var(--primary);
  font-size: 38rpx;
  font-weight: 900;
  line-height: 1;
}

.sky-detail__label {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-detail__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.sky-detail__row-label {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.sky-detail__row-value {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-detail__section {
  position: relative;
  z-index: 2;
  display: block;
  margin: 24rpx 0 10rpx;
  padding-top: 14rpx;
  border-top: 2rpx dashed var(--border);
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.sky-detail__empty {
  display: block;
  color: var(--text-muted);
  font-size: 21rpx;
}

.sky-detail__empty--done {
  color: var(--green);
  font-weight: 700;
}

.sky-detail__group {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  margin-bottom: 8rpx;
}

.sky-detail__group-name {
  flex-shrink: 0;
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-detail__group-body {
  min-width: 0;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
}

.sky-detail__actions {
  position: relative;
  z-index: 2;
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 2rpx dashed var(--border);
}

.sky-chip {
  height: 62rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 2rpx solid var(--primary);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 58rpx;
}

.sky-chip::after {
  border: 0;
}

.sky-chip--muted {
  border-color: var(--border);
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.sky-account-picks {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.sky-account-pick {
  min-width: 168rpx;
  padding: 12rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--paper-warm);
}

.sky-account-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-account-pick__name {
  display: block;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-account-pick__hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-map-scroll {
  position: relative;
  z-index: 2;
  max-height: 46vh;
}

.sky-map-group {
  margin-bottom: 16rpx;
}

.sky-map-group__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 10rpx;
}

.sky-map-group__name {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.sky-map-group__wings {
  flex: 1;
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-map-group__toggle {
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 999rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-map-group__children {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-map-pick {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 20rpx 20rpx 12rpx;
  background: var(--paper-warm);
}

.sky-map-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-map-pick__name {
  color: var(--text);
  font-size: 22rpx;
}

.sky-map-pick__wings {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
}

.sky-map-pick__done {
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-muted);
  font-size: 18rpx;
}

.sky-sheet__summary {
  position: relative;
  z-index: 2;
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  background: var(--primary-bg);
}

.sky-sheet__summary-title {
  display: block;
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 900;
}

.sky-sheet__summary-line {
  display: block;
  margin-top: 6rpx;
  color: var(--text);
  font-size: 21rpx;
}

.sky-reconcile {
  position: relative;
  z-index: 2;
}

.sky-reconcile__row {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.sky-reconcile__diff {
  display: block;
  margin-top: 8rpx;
  color: var(--danger);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.5;
}

.sky-reconcile__diff--ok {
  color: var(--green);
}

.sky-adjust {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 16rpx 0 10rpx;
}

.sky-adjust__btn {
  height: 84rpx;
  flex: 1;
  margin: 0;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 800;
  line-height: 80rpx;
}

.sky-adjust__value {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 40rpx;
  font-weight: 900;
}
</style>
