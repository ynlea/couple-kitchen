<template>
  <page-shell show-back back-title="运营动态与状态" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <template #headerAction>
      <view class="ao-window-tabs">
        <button
          :class="['ao-window-tab', { 'ao-window-tab--active': windowDays === 7 }]"
          @tap="switchWindowDays(7)"
        >
          7天
        </button>
        <button
          :class="['ao-window-tab', { 'ao-window-tab--active': windowDays === 30 }]"
          @tap="switchWindowDays(30)"
        >
          30天
        </button>
      </view>
    </template>

    <view class="ao-page">
      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="ao-scroll"
        @refresherrefresh="handleRefresh"
      >
        <view class="ao-content">
          <!-- 1. 健康与日常摘要 -->
          <view class="ao-card journal-card">
            <view class="ao-card__head">
              <view class="ao-card__title-wrap">
                <text class="ao-card__title">健康与日常摘要</text>
                <text class="ao-card__sub">{{ medicineStatus.hint }}</text>
              </view>
              <text :class="['ao-badge', `ao-badge--${medicineStatus.tone}`]">
                {{ medicineStatus.label }}
              </text>
            </view>

            <view v-if="isLoadingOverview && !overview" class="ao-inline-hint">
              正在整理小家运营数据…
            </view>

            <view v-else-if="overviewError && !overview" class="ao-error-row">
              <text class="ao-error-row__text">{{ overviewError }}</text>
              <button class="ao-pill-btn" hover-class="ao-btn--pressed" @tap="loadOverview">
                重试
              </button>
            </view>

            <template v-else-if="overview">
              <view class="ao-mini-grid">
                <view class="ao-mini-cell" @tap="openRoute(MEDICINE_PURCHASE_LIST_ROUTE)">
                  <text class="ao-mini-cell__num">{{ overview.health.medicines.purchaseNeededCount }}</text>
                  <text class="ao-mini-cell__label">需补货药品</text>
                </view>
                <view class="ao-mini-cell" @tap="openRoute(MEDICINE_CALCULATOR_ROUTE)">
                  <text class="ao-mini-cell__num">{{ overview.health.medicines.lowStockCount }}</text>
                  <text class="ao-mini-cell__label">低库存药品</text>
                </view>
                <view class="ao-mini-cell" @tap="openRoute(COUPLE_NOTES_ROUTE)">
                  <text class="ao-mini-cell__num">{{ overview.todos.reminderDueCount }}</text>
                  <text class="ao-mini-cell__label">到期备忘</text>
                </view>
                <view class="ao-mini-cell" @tap="openRoute(JOURNAL_TIMELINE_ROUTE)">
                  <text class="ao-mini-cell__num">{{ overview.life.journalEventCountInWindow }}</text>
                  <text class="ao-mini-cell__label">近{{ windowDays }}天时光</text>
                </view>
              </view>

              <view class="ao-cycle-box" @tap="openRoute(HEALTH_CYCLE_ROUTE)">
                <view class="ao-cycle-box__body">
                  <text class="ao-cycle-box__label">健康周期摘要</text>
                  <text class="ao-cycle-box__text">{{ cycleSummary }}</text>
                  <text v-if="cycleExtraReminder" class="ao-cycle-box__extra">{{ cycleExtraReminder }}</text>
                </view>
                <line-icon name="arrow-right" size="24rpx" />
              </view>
            </template>
          </view>

          <!-- 2. 待处理事项 -->
          <view class="ao-card journal-card">
            <view class="ao-card__head">
              <view class="ao-card__title-wrap">
                <text class="ao-card__title">待处理事项</text>
                <text class="ao-card__sub">点选条目可直达对应页面处理</text>
              </view>
              <text
                v-if="overview"
                :class="['ao-badge', overview.attention.length > 0 ? 'ao-badge--warn' : 'ao-badge--ok']"
              >
                {{ overview.attention.length > 0 ? `${overview.attention.length} 项` : '已清空' }}
              </text>
            </view>

            <view v-if="overview && overview.attention.length === 0" class="ao-empty">
              <text class="ao-empty__text">一切井井有条，当前没有待处理事项</text>
            </view>

            <view v-else-if="overview" class="ao-item-list">
              <button
                v-for="item in overview.attention"
                :key="item.id"
                class="ao-attention"
                hover-class="ao-btn--pressed"
                @tap="openAttentionTarget(item)"
              >
                <view class="ao-attention__body">
                  <view class="ao-attention__top">
                    <text :class="['ao-tag', item.severity === 'warn' ? 'ao-tag--warn' : 'ao-tag--soft']">
                      {{ attentionDomainLabel(item.domain) }}
                    </text>
                    <text class="ao-attention__title">{{ item.title }}</text>
                  </view>
                  <text class="ao-attention__detail">{{ item.detail }}</text>
                </view>
                <line-icon name="arrow-right" size="24rpx" />
              </button>
            </view>
          </view>

          <!-- 3. 近期家庭动态 -->
          <view class="ao-card journal-card">
            <view class="ao-card__head">
              <view class="ao-card__title-wrap">
                <text class="ao-card__title">近 {{ windowDays }} 天家庭动态</text>
                <text class="ao-card__sub">按时间倒序汇总订单、时光、备忘与评价</text>
              </view>
            </view>

            <view v-if="overview && overview.recentActivity.length === 0" class="ao-empty">
              <text class="ao-empty__text">近 {{ windowDays }} 天暂无新的家庭动态</text>
            </view>

            <view v-else-if="overview" class="ao-item-list">
              <view
                v-for="act in overview.recentActivity"
                :key="act.id"
                class="ao-activity"
                @tap="openActivityTarget(act)"
              >
                <view class="ao-activity__top">
                  <text class="ao-tag ao-tag--soft">{{ activityDomainLabel(act.domain) }}</text>
                  <text class="ao-activity__time">{{ formatRelativeTime(act.occurredAt) }}</text>
                </view>
                <text class="ao-activity__title">{{ act.title }}</text>
                <text v-if="act.detail" class="ao-activity__detail">{{ act.detail }}</text>
              </view>
            </view>
          </view>

          <!-- 4. 微信订阅消息额度 -->
          <view class="ao-card journal-card">
            <view class="ao-card__head">
              <view class="ao-card__title-wrap">
                <text class="ao-card__title">微信订阅消息额度</text>
                <text class="ao-card__sub">
                  {{ notificationPref ? notificationPref.wechat.hint : '查看各类提醒模板剩余推送次数' }}
                </text>
              </view>
              <button class="ao-pill-btn" hover-class="ao-btn--pressed" @tap="openRoute(PROFILE_REMINDERS_ROUTE)">
                提醒设置
              </button>
            </view>

            <view v-if="isLoadingGrants && grants.length === 0" class="ao-inline-hint">
              正在读取订阅额度…
            </view>

            <view v-else-if="grantsError && grants.length === 0" class="ao-error-row">
              <text class="ao-error-row__text">{{ grantsError }}</text>
              <button class="ao-pill-btn" hover-class="ao-btn--pressed" @tap="loadGrants">
                重试
              </button>
            </view>

            <view v-else class="ao-grant-list">
              <view v-for="grant in grants" :key="grant.kind" class="ao-grant-row">
                <view class="ao-grant-row__left">
                  <text class="ao-grant-row__name">{{ notificationKindLabel(grant.kind) }}</text>
                  <text :class="['ao-grant-status', `ao-grant-status--${grant.status}`]">
                    {{ grantStatusLabel(grant.status) }}
                  </text>
                </view>
                <text class="ao-grant-row__count">剩 {{ grant.availableCount }} 次</text>
              </view>
            </view>

            <view class="ao-card__foot">
              <button
                class="ao-primary-pill"
                hover-class="ao-btn--pressed"
                :disabled="grants.length === 0"
                @tap="handleTopUpSubscriptions"
              >
                补充订阅授权
              </button>
              <button
                class="ao-pill-btn"
                hover-class="ao-btn--pressed"
                :disabled="isLoadingGrants"
                @tap="loadGrants"
              >
                {{ isLoadingGrants ? '刷新中…' : '刷新额度' }}
              </button>
            </view>
          </view>

          <!-- 5. 版本与后端服务探测 -->
          <view class="ao-card journal-card">
            <view class="ao-card__head">
              <view class="ao-card__title-wrap">
                <text class="ao-card__title">版本与服务探测</text>
                <text class="ao-card__sub">核对小程序与线上后端版本及接口连通状态</text>
              </view>
              <text
                :class="[
                  'ao-badge',
                  healthState === 'ok'
                    ? 'ao-badge--ok'
                    : (healthState === 'error' ? 'ao-badge--warn' : 'ao-badge--neutral')
                ]"
              >
                {{ healthBadgeText }}
              </text>
            </view>

            <view class="ao-kv-list">
              <view class="ao-kv-row">
                <text class="ao-kv-row__label">小程序版本</text>
                <text class="ao-kv-row__value">v{{ appVersion }}</text>
              </view>
              <view class="ao-kv-row">
                <text class="ao-kv-row__label">后端版本</text>
                <text class="ao-kv-row__value">{{ backendVersionText }}</text>
              </view>
              <view v-if="healthLatencyMs !== null" class="ao-kv-row">
                <text class="ao-kv-row__label">接口耗时</text>
                <text class="ao-kv-row__value">{{ healthLatencyMs }} ms</text>
              </view>
              <view v-if="health?.builtAt" class="ao-kv-row">
                <text class="ao-kv-row__label">构建时间</text>
                <text class="ao-kv-row__value">{{ formatDateTime(health.builtAt) }}</text>
              </view>
              <view v-if="healthError" class="ao-kv-row">
                <text class="ao-kv-row__label">异常信息</text>
                <text class="ao-kv-row__value ao-kv-row__value--danger">{{ healthError }}</text>
              </view>
            </view>

            <view class="ao-card__foot">
              <button
                class="ao-pill-btn"
                hover-class="ao-btn--pressed"
                :disabled="isProbingHealth"
                @tap="probeHealth"
              >
                {{ isProbingHealth ? '探测中…' : '重新探测后端' }}
              </button>
            </view>
          </view>

          <view class="ao-spacer" />
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import {
  ADMIN_DISHES_ROUTE,
  ADMIN_HUB_ROUTE,
  COUPLE_NOTES_ROUTE,
  HEALTH_CYCLE_ROUTE,
  JOURNAL_TIMELINE_ROUTE,
  KITCHEN_ROUTE,
  MEDICINE_CALCULATOR_ROUTE,
  MEDICINE_PURCHASE_LIST_ROUTE,
  ORDERS_ROUTE,
  PROFILE_REMINDERS_ROUTE
} from '../../constants/navigation'
import { getAdminHouseholdOverview, getBackendHealth } from '../../services/admin'
import {
  getNotificationPreferences,
  type NotificationGrantSummary,
  type NotificationKind,
  type NotificationPreferencesResponse
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import type {
  BackendHealthStatus,
  HouseholdOverview,
  HouseholdOverviewActivityItem,
  HouseholdOverviewAttentionItem,
  HouseholdOverviewWindowDays
} from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { switchPrimaryTab } from '../../utils/navigation'
import { triggerLightHaptic } from '../../utils/haptics'
import {
  rememberSubscriptionGrants,
  topUpSubscriptionsOnUserGesture
} from '../../utils/subscription-topup'

/* global __APP_VERSION__ */
const appVersion = __APP_VERSION__

const NOTIFICATION_LABELS: Record<NotificationKind, string> = {
  anniversary_reminder: '纪念日提醒',
  health_cycle_reminder: '健康周期提醒',
  medicine_restock_reminder: '药品补货提醒',
  couple_note_reminder: '小事备忘提醒',
  work_task_completion: '工作任务完成提醒'
}

const GRANT_STATUS_LABELS: Record<NotificationGrantSummary['status'], string> = {
  accepted: '已授权',
  rejected: '已拒绝',
  none: '未授权'
}

const authStore = useAuthStore()

const windowDays = ref<HouseholdOverviewWindowDays>(7)
const overview = ref<HouseholdOverview | null>(null)
const isLoadingOverview = ref(false)
const overviewError = ref('')

const notificationPref = ref<NotificationPreferencesResponse | null>(null)
const isLoadingGrants = ref(false)
const grantsError = ref('')

const health = ref<BackendHealthStatus | null>(null)
const healthLatencyMs = ref<number | null>(null)
const isProbingHealth = ref(false)
const healthError = ref('')
const isRefreshing = ref(false)

const grants = computed(() =>
  (notificationPref.value?.grants ?? []).map(item => ({
    ...item,
    availableCount: Math.max(0, Math.trunc(Number(item.availableCount) || 0))
  }))
)

const medicineStatus = computed(() => {
  if (!overview.value) {
    return { label: '加载中', tone: 'neutral', hint: '同步小家药品与周期摘要' }
  }
  const { lowStockCount, purchaseNeededCount } = overview.value.health.medicines
  if (purchaseNeededCount > 0) {
    return { label: '需补货', tone: 'warn', hint: `${purchaseNeededCount} 种药品建议尽快补货` }
  }
  if (lowStockCount > 0) {
    return { label: '库存偏低', tone: 'warn', hint: `${lowStockCount} 种药品接近低库存` }
  }
  return { label: '库存正常', tone: 'ok', hint: '暂无低库存或补货提醒' }
})

const cycleSummary = computed(() =>
  overview.value?.health.cycle.summary?.trim() ||
  overview.value?.health.cycle.primaryReminder?.trim() ||
  '暂无健康周期摘要'
)

const cycleExtraReminder = computed(() => {
  const summary = overview.value?.health.cycle.summary?.trim()
  const reminder = overview.value?.health.cycle.primaryReminder?.trim()
  return summary && reminder && summary !== reminder ? reminder : ''
})

const healthState = computed<'idle' | 'ok' | 'error'>(() => {
  if (healthError.value) return 'error'
  if (health.value?.status === 'ok') return 'ok'
  return 'idle'
})

const healthBadgeText = computed(() => {
  if (isProbingHealth.value) return '探测中'
  if (healthState.value === 'ok') return '连接正常'
  if (healthState.value === 'error') return '连接异常'
  return '未探测'
})

const backendVersionText = computed(() => {
  if (!health.value?.version) return isProbingHealth.value ? '获取中…' : '—'
  const sha = health.value.gitSha ? ` · ${health.value.gitSha.slice(0, 7)}` : ''
  return `v${health.value.version}${sha}`
})

useDidShow(() => {
  void loadAll()
})

async function loadAll () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return
  await Promise.all([loadOverview(), loadGrants(), probeHealth()])
}

async function loadOverview () {
  if (!authStore.accessToken) return
  isLoadingOverview.value = true
  overviewError.value = ''
  try {
    overview.value = await getAdminHouseholdOverview(authStore.accessToken, windowDays.value)
  } catch (error) {
    overviewError.value = error instanceof Error ? error.message : '加载运营动态失败'
  } finally {
    isLoadingOverview.value = false
  }
}

async function loadGrants () {
  if (!authStore.accessToken) return
  isLoadingGrants.value = true
  grantsError.value = ''
  try {
    const pref = await getNotificationPreferences(authStore.accessToken)
    notificationPref.value = pref
    rememberSubscriptionGrants(pref.grants, authStore.accessToken)
  } catch (error) {
    grantsError.value = error instanceof Error ? error.message : '订阅额度加载失败'
  } finally {
    isLoadingGrants.value = false
  }
}

async function probeHealth () {
  isProbingHealth.value = true
  healthError.value = ''
  const startedAt = Date.now()
  try {
    const result = await getBackendHealth()
    health.value = result
    healthLatencyMs.value = Math.max(1, Date.now() - startedAt)
  } catch (error) {
    healthError.value = error instanceof Error ? error.message : '后端健康检查失败'
    healthLatencyMs.value = null
  } finally {
    isProbingHealth.value = false
  }
}

async function handleRefresh () {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await loadAll()
  } finally {
    isRefreshing.value = false
  }
}

function switchWindowDays (days: HouseholdOverviewWindowDays) {
  if (windowDays.value === days) return
  triggerLightHaptic()
  windowDays.value = days
  void loadOverview()
}

function handleTopUpSubscriptions () {
  triggerLightHaptic()
  // 微信要求在点击手势同步触发订阅弹窗，并在短暂延迟后刷新后端额度展示
  topUpSubscriptionsOnUserGesture()
  setTimeout(() => {
    void loadGrants()
  }, 1500)
}

function openRoute (url: string) {
  triggerLightHaptic()
  if (url === ORDERS_ROUTE) {
    void switchPrimaryTab(ORDERS_ROUTE)
    return
  }
  Taro.navigateTo({ url })
}

function openAttentionTarget (item: HouseholdOverviewAttentionItem) {
  const routeMap: Record<HouseholdOverviewAttentionItem['domain'], string> = {
    menu: ADMIN_DISHES_ROUTE,
    order: KITCHEN_ROUTE,
    note: COUPLE_NOTES_ROUTE,
    medicine: MEDICINE_PURCHASE_LIST_ROUTE
  }
  openRoute(routeMap[item.domain])
}

function openActivityTarget (item: HouseholdOverviewActivityItem) {
  const routeMap: Record<HouseholdOverviewActivityItem['domain'], string> = {
    order: ORDERS_ROUTE,
    journal: JOURNAL_TIMELINE_ROUTE,
    note: COUPLE_NOTES_ROUTE,
    review: ORDERS_ROUTE
  }
  openRoute(routeMap[item.domain])
}

function attentionDomainLabel (domain: HouseholdOverviewAttentionItem['domain']) {
  const map: Record<HouseholdOverviewAttentionItem['domain'], string> = {
    menu: '菜单',
    order: '订单',
    note: '备忘',
    medicine: '药品'
  }
  return map[domain]
}

function activityDomainLabel (domain: HouseholdOverviewActivityItem['domain']) {
  const map: Record<HouseholdOverviewActivityItem['domain'], string> = {
    order: '订单',
    journal: '时光',
    note: '备忘',
    review: '评价'
  }
  return map[domain]
}

function notificationKindLabel (kind: NotificationKind) {
  return NOTIFICATION_LABELS[kind] || kind
}

function grantStatusLabel (status: NotificationGrantSummary['status']) {
  return GRANT_STATUS_LABELS[status] || status
}

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatRelativeTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return '刚刚'
  if (diffMin < 60) return `${diffMin} 分钟前`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} 小时前`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} 天前`
  return `${date.getMonth() + 1}月${date.getDate()}日`
}
</script>

<style lang="scss">
.ao-window-tab::after,
.ao-pill-btn::after,
.ao-primary-pill::after,
.ao-attention::after {
  border: 0;
}

.ao-btn--pressed {
  transform: scale(0.98);
  opacity: 0.9;
}

.ao-window-tabs {
  display: inline-flex;
  padding: 4rpx;
  margin-right: 12rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.ao-window-tab {
  display: inline-flex;
  height: 46rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.ao-window-tab--active {
  background: var(--primary);
  color: #fff;
}

.ao-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.ao-scroll {
  flex: 1;
  min-height: 0;
}

.ao-content {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.ao-spacer {
  height: calc(36rpx + env(safe-area-inset-bottom));
}

.ao-card {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.ao-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.ao-card__title-wrap {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.ao-card__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.ao-card__sub {
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.4;
}

.ao-card__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  padding-top: 4rpx;
}

.ao-badge {
  flex-shrink: 0;
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.2;
}

.ao-badge--ok {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.ao-badge--warn {
  background: var(--danger-bg);
  color: var(--danger);
}

.ao-badge--neutral {
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.ao-mini-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}

.ao-mini-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  padding: 14rpx 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.ao-mini-cell__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.1;
}

.ao-mini-cell__label {
  color: var(--text-secondary);
  font-size: 18rpx;
  text-align: center;
}

.ao-cycle-box {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--primary-bg);
}

.ao-cycle-box__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.ao-cycle-box__label {
  color: var(--text-tertiary);
  font-size: 19rpx;
  font-weight: 600;
}

.ao-cycle-box__text {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.4;
}

.ao-cycle-box__extra {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.ao-item-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.ao-attention {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12rpx;
  margin: 0;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
  text-align: left;
  line-height: 1.4;
}

.ao-attention__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.ao-attention__top {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.ao-attention__title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ao-attention__detail {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.ao-activity {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.ao-activity__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8rpx;
}

.ao-activity__time {
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.ao-activity__title {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.4;
}

.ao-activity__detail {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.ao-tag {
  flex-shrink: 0;
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  font-size: 18rpx;
  font-weight: 700;
}

.ao-tag--warn {
  background: var(--danger-bg);
  color: var(--danger);
}

.ao-tag--soft {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.ao-grant-list {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.ao-grant-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--paper-warm);
}

.ao-grant-row__left {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10rpx;
}

.ao-grant-row__name {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
}

.ao-grant-status {
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  font-size: 18rpx;
  font-weight: 600;
}

.ao-grant-status--accepted {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.ao-grant-status--rejected {
  background: var(--danger-bg);
  color: var(--danger);
}

.ao-grant-status--none {
  background: var(--card);
  color: var(--text-tertiary);
}

.ao-grant-row__count {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}

.ao-kv-list {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.ao-kv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.ao-kv-row__label {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.ao-kv-row__value {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
  text-align: right;
  word-break: break-all;
}

.ao-kv-row__value--danger {
  color: var(--danger);
  font-family: var(--font-body);
}

.ao-pill-btn {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.ao-primary-pill {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.ao-pill-btn[disabled],
.ao-primary-pill[disabled] {
  opacity: 0.5;
}

.ao-empty,
.ao-inline-hint {
  padding: 16rpx 8rpx;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-align: center;
}

.ao-error-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.ao-error-row__text {
  min-width: 0;
  flex: 1;
  color: var(--danger);
  font-size: 21rpx;
}
</style>
