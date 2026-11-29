<template>
  <page-shell show-back back-title="光遇光翼" :back-fallback-url="DISCOVER_ROUTE" :scrollable="false">
    <template #headerAction>
      <view class="sw-header-actions">
        <button class="sw-header-history" aria-label="操作记录" @tap="openHistorySheet">
          <line-icon name="history-file" size="30rpx" />
          <text class="sw-header-history__text">记录</text>
          <text v-if="store.history.length > 0" class="sw-header-history__badge">{{ store.history.length }}</text>
        </button>
        <button class="sw-header-add" aria-label="添加账号" @tap="openAccountForm()">
          <line-icon name="plus" size="40rpx" />
        </button>
      </view>
    </template>

    <view class="sky-page">
      <scroll-view scroll-y class="sky-body">
        <view v-if="!store.hasAccounts" class="sky-empty journal-card">
          <view class="washi-strip" />
          <view class="petal-corner" />
          <line-icon name="star" size="96rpx" />
          <text class="sky-empty__title">先添加一个光遇号</text>
          <text class="sky-empty__desc">填好献祭后的基础翼，就能随时记录跑图和查看还差哪些光翼。</text>
          <button class="sky-btn sky-btn--primary sky-empty__cta" @tap="openAccountForm()">添加账号</button>
        </view>

        <template v-else>
          <!-- 顶部轻量汇总条，给整页一个柔和的视觉起点 -->
          <view class="sky-overview journal-card journal-card--warm">
            <view class="washi-strip" />
            <view class="sky-overview__icon">
              <line-icon name="star" size="56rpx" />
            </view>
            <view class="sky-overview__copy">
              <text class="sky-overview__title">
                {{ store.accounts.length }} 个光遇号 · 已满轮 {{ fullAccountCount }}/{{ store.accounts.length }}
              </text>
              <text class="sky-overview__desc">点卡片查未跑清单与记录 · 单轮满图 {{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
            </view>
          </view>

          <!-- 账号卡片：重点突出当前翼数、进度与可扫读的缺口标签 -->
          <view
            v-for="view in store.accountViews"
            :key="view.account.id"
            class="sky-card journal-card"
            @tap="openAccountDetail(view.account.id)"
          >
            <view class="washi-strip" />
            <view class="petal-corner" />

            <view class="sky-card__head">
              <view class="sky-card__title-wrap">
                <view class="sky-card__name-row">
                  <text class="sky-card__name">{{ view.account.name }}</text>
                  <text class="sky-card__base-pill">基础 {{ view.account.baseWings }} 翼</text>
                </view>
                <text class="sky-card__meta">
                  永久 {{ permanentWingsOf(view.account.baseWings) }} + 重生 {{ SKY_WINGS_REBIRTH_WING }} + 本轮 {{ view.collectedWings }}
                </text>
              </view>
              <view class="sky-card__score">
                <text class="sky-card__wings">{{ view.currentWings }}</text>
                <text class="sky-card__wings-unit">翼</text>
                <line-icon class="sky-card__arrow" name="arrow-right" size="24rpx" />
              </view>
            </view>

            <view class="sky-card__progress">
              <view class="sky-card__progress-head">
                <text class="sky-card__progress-text">
                  本轮 {{ view.collectedCount }}/{{ totalMapCount }} 张图
                </text>
                <text class="sky-card__progress-num">
                  {{ view.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼
                </text>
              </view>
              <view class="sky-card__bar">
                <view class="sky-card__bar-fill" :style="{ width: `${roundPercent(view.collectedWings)}%` }" />
              </view>
            </view>

            <view class="sky-card__missing-wrap">
              <text
                v-if="missingTagSummary(view.account.id).total === 0"
                class="sky-card__done-pill"
              >
                ✓ 本轮全图已跑完
              </text>
              <template v-else>
                <text class="sky-card__missing-label">还差 {{ missingTagSummary(view.account.id).total }} 图</text>
                <text
                  v-for="tag in missingTagSummary(view.account.id).tags"
                  :key="tag"
                  class="sky-card__missing-tag"
                >
                  {{ tag }}
                </text>
                <text
                  v-if="missingTagSummary(view.account.id).rest > 0"
                  class="sky-card__missing-tag sky-card__missing-tag--muted"
                >
                  +{{ missingTagSummary(view.account.id).rest }}
                </text>
              </template>
            </view>
          </view>

          <view class="sky-reset-all-wrap">
            <button class="sky-reset-all" @tap="confirmResetAll">全部献祭重置</button>
          </view>
        </template>
      </scroll-view>

      <view v-if="store.hasAccounts" class="sky-foot">
        <button class="sky-btn sky-btn--primary sky-foot__record" @tap="openRecordSheet()">记一笔</button>
      </view>
    </view>

    <template #floating>
      <app-bottom-sheet
        :open="sheet !== null"
        :title="sheetTitle"
        :description="sheetDescription"
        :icon="sheetIcon"
        @close="closeSheet"
      >
        <!-- 账号详情 -->
        <template v-if="sheet === 'detail' && detailView">
          <view class="sky-detail">
            <view class="sky-detail__hero">
              <view class="sky-detail__hero-main">
                <text class="sky-detail__hero-num">{{ detailView.currentWings }}</text>
                <text class="sky-detail__hero-unit">翼</text>
                <text class="sky-detail__hero-pill">基础 {{ detailView.account.baseWings }} 翼</text>
              </view>
              <view class="sky-detail__row">
                <text class="sky-detail__row-label">本轮已跑 {{ detailView.collectedCount }}/{{ totalMapCount }} 张图</text>
                <text class="sky-detail__row-value">{{ detailView.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
              </view>
              <view class="sky-card__bar">
                <view class="sky-card__bar-fill" :style="{ width: `${roundPercent(detailView.collectedWings)}%` }" />
              </view>
            </view>

            <view class="sky-detail__section-head">
              <text class="sky-detail__section-title">还没跑的图</text>
              <text class="sky-detail__section-count">{{ missingCount(detailView.account.id) }} 张</text>
            </view>
            <view v-if="missingGroups.length === 0" class="sky-detail__done-box">
              <line-icon name="check-done" size="34rpx" />
              <text class="sky-detail__done-text">这一轮全图都跑完啦</text>
            </view>
            <view v-else class="sky-detail__groups">
              <view v-for="group in missingGroups" :key="group.name" class="sky-detail__group-card">
                <view class="sky-detail__group-head">
                  <text class="sky-detail__group-name">{{ group.name }}</text>
                  <text class="sky-detail__group-wings">剩 {{ group.wings }} 翼</text>
                </view>
                <view class="sky-detail__pills">
                  <text v-for="child in group.children" :key="child.id" class="sky-detail__pill">
                    {{ child.name }} +{{ child.wings }}
                  </text>
                </view>
              </view>
            </view>

            <view class="sky-detail__section-head">
              <text class="sky-detail__section-title">已跑过的图</text>
              <text class="sky-detail__section-count">{{ detailView.collectedCount }} 张</text>
            </view>
            <text v-if="collectedGroups.length === 0" class="sky-detail__empty">这一轮还没记过图</text>
            <view v-else class="sky-detail__groups">
              <view v-for="group in collectedGroups" :key="group.name" class="sky-detail__group-card sky-detail__group-card--done">
                <view class="sky-detail__group-head">
                  <text class="sky-detail__group-name">{{ group.name }}</text>
                  <text class="sky-detail__group-wings">{{ group.wings }} 翼</text>
                </view>
                <view class="sky-detail__pills">
                  <text
                    v-for="child in group.children"
                    :key="child.id"
                    class="sky-detail__pill sky-detail__pill--done"
                  >
                    {{ child.name }} {{ child.wings }}
                  </text>
                </view>
              </view>
            </view>

            <view class="sky-detail__section-head">
              <text class="sky-detail__section-title">操作记录</text>
              <text class="sky-detail__section-count">{{ accountHistory.length }} 条</text>
            </view>
            <text v-if="accountHistory.length === 0" class="sky-detail__empty">这个号还没有操作记录</text>
            <view v-else class="sky-history-list">
              <view v-for="entry in accountHistory" :key="entry.id" class="sky-history__card">
                <view class="sky-history__top">
                  <text :class="['sky-history__badge', `sky-history__badge--${entry.kind}`]">
                    {{ historyKindLabel(entry.kind) }}
                  </text>
                  <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
                </view>
                <view class="sky-history__main">
                  <view class="sky-history__body">
                    <text class="sky-history__label">{{ entry.label }}</text>
                    <text v-if="entry.detail" class="sky-history__detail">{{ entry.detail }}</text>
                  </view>
                  <button class="sky-history__undo" @tap.stop="undoHistory(entry.id)">撤销</button>
                </view>
              </view>
            </view>
          </view>
        </template>

        <!-- 添加 / 编辑账号 -->
        <template v-else-if="sheet === 'account'">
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
        </template>

        <!-- 记一笔 -->
        <template v-else-if="sheet === 'record'">
          <text class="sky-field__label">这次是哪几个号跑的</text>
          <view class="sky-account-picks">
            <view
              v-for="view in store.accountViews"
              :key="view.account.id"
              :class="['sky-account-pick', { 'sky-account-pick--active': recordForm.accountIds.includes(view.account.id) }]"
              @tap="toggleRecordAccount(view.account.id)"
            >
              <text class="sky-account-pick__name">{{ view.account.name }}</text>
              <text class="sky-account-pick__hint">
                {{
                  recordForm.accountIds.includes(view.account.id)
                    ? `${view.currentWings} → ${previewWings(view, view.account.id)}`
                    : `当前 ${view.currentWings} 翼`
                }}
              </text>
            </view>
          </view>

          <view v-if="recordForm.accountIds.length === 0" class="sky-sheet-empty">
            <line-icon name="info" size="54rpx" />
            <text class="sky-sheet-empty__text">先点选上面要记录的账号</text>
          </view>

          <view v-else-if="availableMapGroups.length === 0" class="sky-sheet-empty sky-sheet-empty--done">
            <line-icon name="check-done" size="58rpx" />
            <text class="sky-sheet-empty__text">选中的账号本轮全图都跑完啦</text>
          </view>

          <view v-else class="sky-map-groups">
            <view v-for="group in availableMapGroups" :key="group.id" class="sky-map-group">
              <view class="sky-map-group__head">
                <view class="sky-map-group__title-wrap">
                  <text class="sky-map-group__name">{{ group.name }}</text>
                  <text class="sky-map-group__wings">剩 {{ group.children.length }} 张 · {{ group.remainingWings }} 翼</text>
                </view>
                <view
                  :class="['sky-map-group__toggle', { 'sky-map-group__toggle--active': isGroupFullyPicked(group) }]"
                  @tap="toggleGroupAll(group)"
                >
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
                  <text class="sky-map-pick__wings">+{{ child.wings }}</text>
                  <text v-if="isChildPartiallyRun(child.id)" class="sky-map-pick__partial">部分已跑</text>
                </view>
              </view>
            </view>
          </view>
          <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
        </template>

        <!-- 对账 -->
        <template v-else-if="sheet === 'reconcile' && reconcileAccount">
          <view class="sky-reconcile">
            <view class="sky-reconcile__stats">
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">工具算的</text>
                <text class="sky-reconcile__stat-num">{{ reconcileToolWings }} 翼</text>
              </view>
              <view class="sky-reconcile__stat">
                <text class="sky-reconcile__stat-label">本轮已跑</text>
                <text class="sky-reconcile__stat-num">{{ reconcileCollectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }}</text>
              </view>
            </view>

            <view class="sky-field">
              <text class="sky-field__label">游戏里实际显示</text>
              <input v-model="reconcileForm.actualWings" class="sky-field__input" type="number" placeholder="例如 186" />
            </view>

            <view
              :class="[
                'sky-reconcile__result',
                {
                  'sky-reconcile__result--ok': reconcileDiff === 0,
                  'sky-reconcile__result--diff': reconcileDiff !== null && reconcileDiff !== 0
                }
              ]"
            >
              <text class="sky-reconcile__diff">{{ reconcileDiffText }}</text>
              <button
                v-if="reconcileDiff !== null && reconcileDiff > 0"
                class="sky-reconcile__fix"
                @tap="openAccountForm(reconcileAccount.id)"
              >
                去改基础翼
              </button>
              <button
                v-else-if="reconcileDiff !== null && reconcileDiff < 0"
                class="sky-reconcile__fix"
                @tap="openRecordSheet(reconcileAccount.id)"
              >
                去记一笔
              </button>
            </view>
          </view>
        </template>

        <!-- 全部号的操作记录 -->
        <template v-else-if="sheet === 'history'">
          <view v-if="store.history.length === 0" class="sky-sheet-empty">
            <line-icon name="history-file" size="64rpx" />
            <text class="sky-sheet-empty__text">还没有操作记录</text>
          </view>
          <view v-else class="sky-history-list">
            <view v-for="entry in store.history" :key="entry.id" class="sky-history__card">
              <view class="sky-history__top">
                <text :class="['sky-history__badge', `sky-history__badge--${entry.kind}`]">
                  {{ historyKindLabel(entry.kind) }}
                </text>
                <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
              </view>
              <view class="sky-history__main">
                <view class="sky-history__body">
                  <text class="sky-history__label">{{ entry.label }}</text>
                  <text v-if="entry.detail" class="sky-history__detail">{{ entry.detail }}</text>
                </view>
                <button class="sky-history__undo" @tap.stop="undoHistory(entry.id)">撤销</button>
              </view>
            </view>
          </view>
        </template>

        <!-- 献祭重置 -->
        <template v-else-if="sheet === 'reset'">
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
        </template>

        <!-- 统一的底部操作区 -->
        <template v-if="hasSheetFooter" #footer>
          <template v-if="sheet === 'detail' && detailView">
            <view class="sky-detail__footer">
              <button
                v-if="missingCount(detailView.account.id) > 0"
                class="sky-btn sky-btn--primary sky-detail__primary-btn"
                @tap="openRecordSheet(detailView.account.id)"
              >
                记一笔
              </button>
              <view class="sky-detail__actions">
                <button class="sky-chip" @tap="openAccountForm(detailView.account.id)">编辑</button>
                <button class="sky-chip" @tap="openReconcileSheet(detailView.account.id)">对账</button>
                <button class="sky-chip" @tap="confirmResetAccount(detailView.account.id)">献祭重置</button>
                <button class="sky-chip sky-chip--danger" @tap="confirmRemoveAccount(detailView.account.id)">删除</button>
              </view>
            </view>
          </template>

          <button v-else-if="sheet === 'account'" class="sky-btn sky-btn--primary sky-sheet__submit" @tap="submitAccountForm">
            保存账号
          </button>

          <template v-else-if="sheet === 'record'">
            <view v-if="pickedChildIds.length > 0 && recordForm.accountIds.length > 0" class="sky-record-summary">
              <text class="sky-record-summary__title">
                已选 {{ pickedChildIds.length }} 张图 · 合计 +{{ totalRecordDelta }} 翼
              </text>
              <text class="sky-record-summary__line">{{ recordPreviewText }}</text>
            </view>
            <button
              class="sky-btn sky-btn--primary sky-sheet__submit"
              :disabled="pickedChildIds.length === 0 || recordForm.accountIds.length === 0"
              @tap="submitRecord"
            >
              确认加分
            </button>
          </template>

          <button v-else-if="sheet === 'reconcile'" class="sky-btn sky-btn--primary sky-sheet__submit" @tap="closeSheet">
            完成对账
          </button>

          <button v-else-if="sheet === 'reset'" class="sky-btn sky-btn--primary sky-sheet__submit" @tap="submitReset">
            确认重置
          </button>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import {
  SKY_MAP_CHILDREN,
  SKY_MAP_GROUPS,
  SKY_WINGS_REBIRTH_WING,
  SKY_WINGS_ROUND_CAPACITY,
  sumSkyMapChildWings
} from '../../constants/sky-wings'
import type { SkyMapChild } from '../../constants/sky-wings'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { SkyWingAccount, SkyWingHistoryEntry, SkyWingHistoryKind } from '../../stores/sky-wings'
import { useThemeStore } from '../../stores/theme'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type SheetName = 'detail' | 'account' | 'record' | 'reconcile' | 'reset' | 'history' | null

interface AvailableMapGroup {
  id: string
  name: string
  children: SkyMapChild[]
  remainingWings: number
}

interface DetailMapGroup {
  name: string
  wings: number
  children: SkyMapChild[]
}

const totalMapCount = SKY_MAP_CHILDREN.length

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

const resetTargetIds = ref<string[]>([])
const resetForm = reactive({ baseWings: {} as Record<string, number> })

const fullAccountCount = computed(() =>
  store.accountViews.filter(view => view.collectedWings >= SKY_WINGS_ROUND_CAPACITY).length
)

const detailView = computed(() => {
  if (!detailAccountId.value) return null
  return store.accountViews.find(item => item.account.id === detailAccountId.value) ?? null
})

const accountHistory = computed<SkyWingHistoryEntry[]>(() => {
  if (!detailAccountId.value) return []
  return store.getAccountHistory(detailAccountId.value)
})

const collectedGroups = computed<DetailMapGroup[]>(() => {
  const account = detailView.value?.account
  if (!account) return []
  return buildDetailGroups(new Set(account.collectedChildIds))
})

const missingGroups = computed<DetailMapGroup[]>(() => {
  if (!detailAccountId.value) return []
  return buildDetailGroups(new Set(store.getMissingChildIds(detailAccountId.value)))
})

const selectedRecordViews = computed(() =>
  store.accountViews.filter(view => recordForm.accountIds.includes(view.account.id))
)

/** 记一笔只展示至少一个选中账号还没跑过的小图；全跑完的大组直接隐藏。 */
const availableMapGroups = computed<AvailableMapGroup[]>(() => {
  const views = selectedRecordViews.value
  if (views.length === 0) return []
  return SKY_MAP_GROUPS.reduce<AvailableMapGroup[]>((groups, group) => {
    const children = group.children.filter(child =>
      views.some(view => !view.collectedChildIds.has(child.id))
    )
    if (children.length > 0) {
      groups.push({
        id: group.id,
        name: group.name,
        children,
        remainingWings: children.reduce((sum, child) => sum + child.wings, 0)
      })
    }
    return groups
  }, [])
})

const availableChildIdSet = computed(() =>
  new Set(availableMapGroups.value.flatMap(group => group.children.map(child => child.id)))
)

const totalRecordDelta = computed(() => {
  return selectedRecordViews.value.reduce((sum, view) => {
    return sum + (previewWings(view, view.account.id) - view.currentWings)
  }, 0)
})

const recordPreviewText = computed(() => {
  return selectedRecordViews.value
    .map(view => {
      const nextWings = previewWings(view, view.account.id)
      const delta = nextWings - view.currentWings
      return delta > 0
        ? `${view.account.name} ${view.currentWings}→${nextWings}`
        : `${view.account.name} 无需补`
    })
    .join(' · ')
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
  if (reconcileDiff.value === null) return '填上游戏里的当前翼数，这里会算出差异原因'
  if (reconcileDiff.value === 0) return '完全对上了，工具和游戏一致'
  if (reconcileDiff.value > 0) {
    return `工具比游戏多 ${reconcileDiff.value} 翼：可能漏记了撞掉或献祭损失的翼，可以去改基础翼。`
  }
  return `游戏比工具多 ${Math.abs(reconcileDiff.value)} 翼：可能有跑过的图还没记上，可以补记一笔。`
})

const resetAccounts = computed(() => {
  return resetTargetIds.value
    .map(accountId => store.getAccount(accountId))
    .filter((account): account is SkyWingAccount => Boolean(account))
})

const sheetTitle = computed(() => {
  switch (sheet.value) {
    case 'detail':
      return detailView.value?.account.name ?? '账号详情'
    case 'account':
      return editingAccountId.value ? '编辑账号' : '添加账号'
    case 'record':
      return '记一笔'
    case 'reconcile':
      return reconcileAccount.value ? `对账 · ${reconcileAccount.value.name}` : '对账'
    case 'history':
      return '操作记录'
    case 'reset':
      return '献祭重置'
    default:
      return ''
  }
})

const sheetDescription = computed(() => {
  switch (sheet.value) {
    case 'detail':
      return detailView.value
        ? `永久 ${permanentWingsOf(detailView.value.account.baseWings)} 翼 + 重生 ${SKY_WINGS_REBIRTH_WING} 翼 + 本轮 ${detailView.value.collectedWings} 翼`
        : ''
    case 'record':
      return '仅显示所选账号还没跑过的小图'
    case 'history':
      return '仅保存在本机，随时可撤销恢复'
    case 'reset':
      return '清空本轮跑图进度，并更新下一轮基础翼'
    default:
      return ''
  }
})

const sheetIcon = computed<IconName | undefined>(() => {
  switch (sheet.value) {
    case 'detail':
      return 'star'
    case 'account':
      return 'edit'
    case 'record':
      return 'check-done'
    case 'reconcile':
      return 'info'
    case 'history':
      return 'history-file'
    case 'reset':
      return 'settings'
    default:
      return undefined
  }
})

const hasSheetFooter = computed(() => sheet.value !== null && sheet.value !== 'history')

function permanentWingsOf (baseWings: number) {
  return Math.max(0, baseWings - SKY_WINGS_REBIRTH_WING)
}

function buildDetailGroups (targetSet: Set<string>): DetailMapGroup[] {
  return SKY_MAP_GROUPS.reduce<DetailMapGroup[]>((groups, group) => {
    const matched = group.children.filter(child => targetSet.has(child.id))
    if (matched.length > 0) {
      groups.push({
        name: group.name,
        wings: matched.reduce((sum, child) => sum + child.wings, 0),
        children: matched
      })
    }
    return groups
  }, [])
}

function missingCount (accountId: string) {
  return store.getMissingChildIds(accountId).length
}

function missingTagSummary (accountId: string) {
  const missingIds = store.getMissingChildIds(accountId)
  if (missingIds.length === 0) return { total: 0, tags: [] as string[], rest: 0 }
  const missing = new Set(missingIds)
  const labels: string[] = []
  SKY_MAP_GROUPS.forEach(group => {
    group.children.forEach(child => {
      if (missing.has(child.id)) {
        labels.push(`${group.name}·${child.name}`)
      }
    })
  })
  const tags = labels.slice(0, 3)
  return {
    total: labels.length,
    tags,
    rest: Math.max(0, labels.length - tags.length)
  }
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

function openRecordSheet (presetAccountId?: string) {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  if (presetAccountId) {
    recordForm.accountIds = [presetAccountId]
  } else {
    const incompleteIds = store.accountViews
      .filter(view => view.collectedWings < SKY_WINGS_ROUND_CAPACITY)
      .map(view => view.account.id)
    recordForm.accountIds = incompleteIds.length > 0
      ? incompleteIds
      : store.accounts.map(account => account.id)
  }
  pickedChildIds.value = []
  sheet.value = 'record'
}

function toggleRecordAccount (accountId: string) {
  recordForm.accountIds = recordForm.accountIds.includes(accountId)
    ? recordForm.accountIds.filter(id => id !== accountId)
    : [...recordForm.accountIds, accountId]
  // 切换账号后自动去掉在当前选中账号里已经全跑过的无效勾选项
  const validSet = availableChildIdSet.value
  pickedChildIds.value = pickedChildIds.value.filter(childId => validSet.has(childId))
}

function isChildPicked (childId: string) {
  return pickedChildIds.value.includes(childId)
}

/** 仅当多选账号时，提示部分账号已跑过（但仍可为未跑的账号补记）。 */
function isChildPartiallyRun (childId: string) {
  const views = selectedRecordViews.value
  if (views.length <= 1) return false
  return views.some(view => view.collectedChildIds.has(childId))
}

function toggleChild (childId: string) {
  pickedChildIds.value = isChildPicked(childId)
    ? pickedChildIds.value.filter(id => id !== childId)
    : [...pickedChildIds.value, childId]
}

function isGroupFullyPicked (group: AvailableMapGroup) {
  return group.children.length > 0 && group.children.every(child => isChildPicked(child.id))
}

function toggleGroupAll (group: AvailableMapGroup) {
  const groupIds = group.children.map(child => child.id)
  if (isGroupFullyPicked(group)) {
    pickedChildIds.value = pickedChildIds.value.filter(id => !groupIds.includes(id))
    return
  }
  pickedChildIds.value = Array.from(new Set([...pickedChildIds.value, ...groupIds]))
}

function submitRecord () {
  sheetError.value = ''
  if (recordForm.accountIds.length === 0) {
    sheetError.value = '至少选一个号'
    return
  }
  if (pickedChildIds.value.length === 0) {
    sheetError.value = '先勾上这次跑过的小图'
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

function openHistorySheet () {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  sheet.value = 'history'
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

function historyKindLabel (kind: SkyWingHistoryKind) {
  if (kind === 'run') return '记一笔'
  if (kind === 'reset') return '献祭重置'
  return '微调'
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
  padding: 24rpx 30rpx 0;
  box-sizing: border-box;
}

.sky-body {
  flex: 1;
  min-height: 0;
  padding-bottom: 24rpx;
  box-sizing: border-box;
}

.sw-header-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10rpx;
  margin-right: 14rpx;
}

.sw-header-history {
  display: flex;
  height: 68rpx;
  align-items: center;
  gap: 8rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text);
  box-shadow: var(--shadow-sm);
}

.sw-header-history::after {
  border: 0;
}

.sw-header-history__text {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.sw-header-history__badge {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 800;
  line-height: 30rpx;
  text-align: center;
}

.sw-header-add {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 2rpx solid var(--border);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  box-shadow: var(--shadow-sm);
}

.sw-header-add::after {
  border: 0;
}

.sky-btn {
  display: flex;
  height: 78rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 800;
  font-family: var(--font-body);
}

.sky-btn::after {
  border: 0;
}

.sky-btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: 3rpx 4rpx 0 var(--brand-shadow);
}

.sky-btn--primary[disabled] {
  opacity: 0.45;
  box-shadow: none;
}

.sky-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin-top: 28rpx;
  padding: 64rpx 40rpx 56rpx;
  color: var(--primary);
  text-align: center;
}

.sky-empty__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.sky-empty__desc {
  max-width: 460rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.sky-empty__cta {
  width: 320rpx;
  flex: 0 0 auto;
  margin-top: 10rpx;
}

.sky-overview {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 24rpx 22rpx;
}

.sky-overview__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 22rpx;
  background: var(--card);
}

.sky-overview__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.sky-overview__title {
  display: block;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 800;
}

.sky-overview__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card {
  margin-top: 22rpx;
  padding: 28rpx 26rpx 24rpx;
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
  min-width: 0;
  flex: 1;
}

.sky-card__name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-card__name {
  color: var(--text);
  font-size: 31rpx;
  font-weight: 800;
}

.sky-card__base-pill {
  padding: 4rpx 14rpx;
  border: 2rpx solid var(--border);
  border-radius: 999rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}

.sky-card__meta {
  display: block;
  margin-top: 8rpx;
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-card__score {
  display: flex;
  flex-shrink: 0;
  align-items: baseline;
}

.sky-card__wings {
  color: var(--primary-strong);
  font-size: 50rpx;
  font-weight: 900;
  line-height: 1;
}

.sky-card__wings-unit {
  margin-left: 4rpx;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 800;
}

.sky-card__arrow {
  margin-left: 10rpx;
  opacity: 0.6;
}

.sky-card__progress {
  position: relative;
  z-index: 2;
  margin-top: 18rpx;
}

.sky-card__progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.sky-card__progress-text {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__progress-num {
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 800;
}

.sky-card__bar {
  height: 14rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--gray-bg);
}

.sky-card__bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
  transition: width 240ms ease;
}

.sky-card__missing-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
  margin-top: 16rpx;
}

.sky-card__done-pill {
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 800;
}

.sky-card__missing-label {
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-card__missing-tag {
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.sky-card__missing-tag--muted {
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.sky-reset-all-wrap {
  display: flex;
  justify-content: center;
  margin: 26rpx 0 8rpx;
}

.sky-reset-all {
  height: 58rpx;
  padding: 0 26rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 999rpx;
  background: transparent;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 54rpx;
}

.sky-reset-all::after {
  border: 0;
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

.sky-sheet__hint,
.sky-sheet__error {
  display: block;
  margin-bottom: 14rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.sky-sheet__error {
  margin-top: 12rpx;
  color: var(--danger);
  font-weight: 700;
}

.sky-sheet__submit {
  width: 100%;
  height: 84rpx;
  font-size: 27rpx;
}

.sky-field {
  margin-bottom: 18rpx;
}

.sky-field__label {
  display: block;
  margin-bottom: 10rpx;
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

.sky-detail__hero {
  margin-bottom: 22rpx;
  padding: 20rpx 22rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--paper-warm);
}

.sky-detail__hero-main {
  display: flex;
  align-items: baseline;
  margin-bottom: 14rpx;
}

.sky-detail__hero-num {
  color: var(--primary-strong);
  font-size: 68rpx;
  font-weight: 900;
  line-height: 1;
}

.sky-detail__hero-unit {
  margin-left: 6rpx;
  color: var(--primary);
  font-size: 25rpx;
  font-weight: 800;
}

.sky-detail__hero-pill {
  margin-left: auto;
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--border);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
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
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 800;
}

.sky-detail__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 26rpx 0 12rpx;
  padding-top: 16rpx;
  border-top: 2rpx dashed var(--border);
}

.sky-detail__section-title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 800;
}

.sky-detail__section-count {
  color: var(--text-muted);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-detail__empty {
  display: block;
  padding: 10rpx 0;
  color: var(--text-muted);
  font-size: 22rpx;
}

.sky-detail__done-box {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 16rpx 20rpx;
  border-radius: 14rpx 22rpx 22rpx 14rpx;
  background: var(--green-bg);
}

.sky-detail__done-text {
  color: var(--accent-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-detail__groups {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.sky-detail__group-card {
  padding: 14rpx 16rpx;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 22rpx 22rpx 14rpx;
  background: var(--paper-warm);
}

.sky-detail__group-card--done {
  background: var(--card);
}

.sky-detail__group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.sky-detail__group-name {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 800;
}

.sky-detail__group-wings {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-detail__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.sky-detail__pill {
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.sky-detail__pill--done {
  background: var(--green-bg);
  color: var(--accent-strong);
}

.sky-detail__footer {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.sky-detail__primary-btn {
  height: 76rpx;
  flex: 0 0 auto;
}

.sky-detail__actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.sky-chip {
  flex: 1;
  height: 62rpx;
  margin: 0;
  padding: 0 12rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 12rpx 20rpx 20rpx 12rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 58rpx;
  text-align: center;
}

.sky-chip::after {
  border: 0;
}

.sky-chip--danger {
  flex: 0 0 auto;
  padding: 0 20rpx;
  border-color: var(--border);
  background: var(--danger-bg);
  color: var(--danger);
}

.sky-account-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 20rpx;
}

.sky-account-pick {
  min-width: 160rpx;
  padding: 12rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 22rpx 22rpx 14rpx;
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
  font-weight: 800;
}

.sky-account-pick__hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-sheet-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 44rpx 24rpx;
  border: 2rpx dashed var(--border);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--paper-warm);
  text-align: center;
}

.sky-sheet-empty--done {
  border-color: var(--accent);
  background: var(--green-bg);
}

.sky-sheet-empty__text {
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-map-groups {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.sky-map-group {
  padding: 16rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--paper-warm);
}

.sky-map-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  margin-bottom: 12rpx;
}

.sky-map-group__title-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.sky-map-group__name {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 800;
}

.sky-map-group__wings {
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-map-group__toggle {
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}

.sky-map-group__toggle--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.sky-map-group__children {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-map-pick {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 11rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 22rpx 22rpx 14rpx;
  background: var(--card);
}

.sky-map-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-map-pick__name {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-map-pick__wings {
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 800;
}

.sky-map-pick__partial {
  padding: 2rpx 8rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-muted);
  font-size: 18rpx;
}

.sky-record-summary {
  margin-bottom: 12rpx;
  padding: 12rpx 16rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--primary-bg);
}

.sky-record-summary__title {
  display: block;
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 800;
}

.sky-record-summary__line {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-history-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.sky-history__card {
  padding: 16rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 24rpx 24rpx 14rpx;
  background: var(--paper-warm);
}

.sky-history__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.sky-history__badge {
  padding: 3rpx 12rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 800;
}

.sky-history__badge--reset {
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.sky-history__time {
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-history__main {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.sky-history__body {
  min-width: 0;
  flex: 1;
}

.sky-history__label {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.sky-history__detail {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.45;
}

.sky-history__undo {
  flex-shrink: 0;
  height: 54rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 12rpx 20rpx 20rpx 12rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 50rpx;
}

.sky-history__undo::after {
  border: 0;
}

.sky-reconcile__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.sky-reconcile__stat {
  padding: 16rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 22rpx 22rpx 14rpx;
  background: var(--paper-warm);
}

.sky-reconcile__stat-label {
  display: block;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-reconcile__stat-num {
  display: block;
  margin-top: 6rpx;
  color: var(--primary-strong);
  font-size: 32rpx;
  font-weight: 900;
}

.sky-reconcile__result {
  padding: 16rpx 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 14rpx 22rpx 22rpx 14rpx;
  background: var(--paper-warm);
}

.sky-reconcile__result--ok {
  border-color: var(--accent);
  background: var(--green-bg);
}

.sky-reconcile__result--diff {
  border-color: var(--border-strong);
  background: var(--danger-bg);
}

.sky-reconcile__diff {
  display: block;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.5;
}

.sky-reconcile__result--ok .sky-reconcile__diff {
  color: var(--accent-strong);
}

.sky-reconcile__result--diff .sky-reconcile__diff {
  color: var(--danger);
}

.sky-reconcile__fix {
  display: inline-flex;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin-top: 12rpx;
  padding: 0 22rpx;
  border: 2rpx solid var(--primary);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 800;
}

.sky-reconcile__fix::after {
  border: 0;
}
</style>
