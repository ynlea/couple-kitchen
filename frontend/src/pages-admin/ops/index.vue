<template>
  <page-shell show-back back-title="运营动态与状态" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <template #headerAction>
      <view class="adm-tabs adm-tabs--compact ops-window">
        <button
          :class="['adm-tab', { 'adm-tab--active': windowDays === 7 }]"
          hover-class="adm-btn--pressed"
          @tap="switchWindowDays(7)"
        >
          7天
        </button>
        <button
          :class="['adm-tab', { 'adm-tab--active': windowDays === 30 }]"
          hover-class="adm-btn--pressed"
          @tap="switchWindowDays(30)"
        >
          30天
        </button>
      </view>
    </template>

    <view class="adm-fixed-page">
      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="adm-scroll"
        @refresherrefresh="handleRefresh"
      >
        <view class="adm-stack">
          <!-- 核心总览 + 可视化分布图 -->
          <view class="adm-hero journal-card">
            <view class="adm-card__head">
              <view class="adm-card__title-wrap">
                <view class="adm-icon-tray adm-icon-tray--sm">
                  <line-icon name="clock" size="30rpx" />
                </view>
                <view>
                  <text class="adm-card__title">{{ overview?.household.name || '小家运营看板' }}</text>
                  <text class="adm-card__sub">近 {{ windowDays }} 天统计快照</text>
                </view>
              </view>
              <text
                :class="['adm-badge', healthBadgeClass]"
                @tap="openRoute(ADMIN_OPS_SYSTEM_ROUTE)"
              >
                {{ healthBadgeText }}
              </text>
            </view>

            <view v-if="isLoadingOverview && !overview" class="ops-inline-hint">
              正在同步小家运营指标…
            </view>

            <view v-else-if="overviewError && !overview" class="ops-error-row">
              <text class="adm-error">{{ overviewError }}</text>
              <button class="adm-btn adm-btn--sm adm-btn--primary" hover-class="adm-btn--pressed" @tap="loadOverview">
                重试
              </button>
            </view>

            <template v-else-if="overview">
              <view class="adm-metric-grid">
                <view class="adm-metric" @tap="openRoute(ADMIN_DISHES_ROUTE)">
                  <view class="adm-metric__head">
                    <text class="adm-metric__label">在售菜品</text>
                    <line-icon name="hot-dish" size="26rpx" />
                  </view>
                  <text class="adm-metric__num adm-metric__num--primary">{{ overview.menu.visibleDishCount }}</text>
                  <text class="adm-metric__sub">共 {{ overview.menu.activeDishCount }} 道菜</text>
                </view>

                <view class="adm-metric" @tap="openRoute(ORDERS_ROUTE)">
                  <view class="adm-metric__head">
                    <text class="adm-metric__label">近{{ windowDays }}天成单</text>
                    <line-icon name="orders" size="26rpx" />
                  </view>
                  <text class="adm-metric__num">{{ overview.orders.completedInWindow }}</text>
                  <text class="adm-metric__sub">进行中 {{ overview.orders.openCount }} 单</text>
                </view>

                <view class="adm-metric" @tap="openRoute(JOURNAL_TIMELINE_ROUTE)">
                  <view class="adm-metric__head">
                    <text class="adm-metric__label">近{{ windowDays }}天时光</text>
                    <line-icon name="journal-timeline" size="26rpx" />
                  </view>
                  <text class="adm-metric__num adm-metric__num--accent">{{ overview.life.journalEventCountInWindow }}</text>
                  <text class="adm-metric__sub">备忘 {{ overview.todos.activeNoteCount }} 条</text>
                </view>

                <view class="adm-metric" @tap="openActivityPage('attention')">
                  <view class="adm-metric__head">
                    <text class="adm-metric__label">待处理事项</text>
                    <line-icon name="medicine-restock-reminder" size="26rpx" />
                  </view>
                  <text :class="['adm-metric__num', overview.attention.length > 0 ? 'adm-metric__num--danger' : 'adm-metric__num--accent']">
                    {{ overview.attention.length }}
                  </text>
                  <text class="adm-metric__sub">需补药 {{ overview.health.medicines.purchaseNeededCount }} 种</text>
                </view>
              </view>

              <!-- 图表 1：菜单配图完善度 -->
              <view class="adm-chart-block">
                <view class="adm-chart-block__head">
                  <text class="adm-chart-block__title">菜单配图完善度</text>
                  <text class="adm-chart-block__val">{{ menuPhotoRate }}%</text>
                </view>
                <view class="adm-bar">
                  <view
                    v-if="menuPhotoRate > 0"
                    class="adm-bar__seg adm-bar__seg--primary"
                    :style="{ width: `${menuPhotoRate}%` }"
                  />
                  <view
                    v-if="menuPhotoRate < 100"
                    class="adm-bar__seg adm-bar__seg--muted"
                    :style="{ width: `${100 - menuPhotoRate}%` }"
                  />
                </view>
                <view class="adm-legend">
                  <view class="adm-legend__item">
                    <view class="adm-legend__dot adm-legend__dot--primary" />
                    <text class="adm-legend__text">已配图 {{ menuWithImageCount }}</text>
                  </view>
                  <view class="adm-legend__item">
                    <view class="adm-legend__dot adm-legend__dot--warn" />
                    <text class="adm-legend__text">待补图 {{ overview.menu.missingImageCount }}</text>
                  </view>
                </view>
              </view>

              <!-- 图表 2：近 N 天家庭动态结构 -->
              <view class="adm-chart-block" @tap="openActivityPage('activity')">
                <view class="adm-chart-block__head">
                  <text class="adm-chart-block__title">家庭动态构成</text>
                  <text class="adm-chart-block__val">{{ activitySummary.total }} 条</text>
                </view>
                <view class="adm-bar">
                  <template v-if="activitySummary.total > 0">
                    <view
                      v-for="seg in activitySegments"
                      :key="seg.key"
                      :class="['adm-bar__seg', `adm-bar__seg--${seg.tone}`]"
                      :style="{ width: `${seg.pct}%` }"
                    />
                  </template>
                  <view v-else class="adm-bar__seg adm-bar__seg--muted" style="width: 100%" />
                </view>
                <view class="adm-legend">
                  <view v-for="item in activityLegend" :key="item.key" class="adm-legend__item">
                    <view :class="['adm-legend__dot', `adm-legend__dot--${item.tone}`]" />
                    <text class="adm-legend__text">{{ item.label }} {{ item.count }}</text>
                  </view>
                </view>
              </view>
            </template>
          </view>

          <!-- 健康与药品速览 -->
          <view v-if="overview" class="adm-section">
            <view class="adm-section__head">
              <text class="adm-section__title">健康与日常</text>
            </view>
            <view class="adm-nav-group journal-card">
              <button
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openRoute(HEALTH_CYCLE_ROUTE)"
              >
                <view class="adm-icon-tray adm-icon-tray--sm">
                  <line-icon name="period-tracker" size="30rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">健康周期</text>
                  <text class="adm-nav-row__sub">{{ cycleSummary }}</text>
                </view>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>

              <button
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openRoute(MEDICINE_PURCHASE_LIST_ROUTE)"
              >
                <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--accent">
                  <line-icon name="medicine-calculator" size="30rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">小药箱库存</text>
                  <text class="adm-nav-row__sub">{{ medicineStatus.hint }}</text>
                </view>
                <text :class="['adm-badge', medicineStatus.badgeClass]">{{ medicineStatus.label }}</text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>
            </view>
          </view>

          <!-- 三个专题子页面入口 -->
          <view class="adm-section">
            <view class="adm-section__head">
              <text class="adm-section__title">状态明细</text>
            </view>
            <view class="adm-nav-group journal-card">
              <button
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openActivityPage('attention')"
              >
                <view class="adm-icon-tray">
                  <line-icon name="journal-timeline" size="34rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">待处理与家庭动态</text>
                  <text class="adm-nav-row__sub">
                    {{ overview ? `${overview.attention.length} 项待办 · 近 ${windowDays} 天 ${overview.recentActivity.length} 条动态` : '查看待办与时间轴记录' }}
                  </text>
                </view>
                <text
                  v-if="overview"
                  :class="['adm-badge', overview.attention.length > 0 ? 'adm-badge--danger' : 'adm-badge--accent']"
                >
                  {{ overview.attention.length > 0 ? `${overview.attention.length} 项` : '已清空' }}
                </text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>

              <button
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openRoute(ADMIN_OPS_SUBSCRIPTIONS_ROUTE)"
              >
                <view class="adm-icon-tray adm-icon-tray--accent">
                  <line-icon name="wechat-reminder-bell" size="34rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">微信订阅额度</text>
                  <text class="adm-nav-row__sub">{{ grantsSubtext }}</text>
                </view>
                <text :class="['adm-badge', totalGrantCount > 0 ? 'adm-badge--primary' : 'adm-badge--danger']">
                  {{ grants.length > 0 ? `剩 ${totalGrantCount} 次` : '查看' }}
                </text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>

              <button
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openRoute(ADMIN_OPS_SYSTEM_ROUTE)"
              >
                <view class="adm-icon-tray adm-icon-tray--warm">
                  <line-icon name="security-check" size="34rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">版本与服务探测</text>
                  <text class="adm-nav-row__sub">小程序 v{{ appVersion }} · 后端 {{ backendVersionShort }}</text>
                </view>
                <text :class="['adm-badge', healthBadgeClass]">{{ healthShortText }}</text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>
            </view>
          </view>

          <view class="adm-spacer" />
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
  ADMIN_OPS_ACTIVITY_ROUTE,
  ADMIN_OPS_SUBSCRIPTIONS_ROUTE,
  ADMIN_OPS_SYSTEM_ROUTE,
  HEALTH_CYCLE_ROUTE,
  JOURNAL_TIMELINE_ROUTE,
  MEDICINE_PURCHASE_LIST_ROUTE,
  ORDERS_ROUTE
} from '../../constants/navigation'
import { getAdminHouseholdOverview, getBackendHealth } from '../../services/admin'
import {
  getNotificationPreferences,
  type NotificationPreferencesResponse
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import type {
  BackendHealthStatus,
  HouseholdOverview,
  HouseholdOverviewWindowDays
} from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { switchPrimaryTab } from '../../utils/navigation'
import { rememberSubscriptionGrants } from '../../utils/subscription-topup'

/* global __APP_VERSION__ */
const appVersion = __APP_VERSION__

const authStore = useAuthStore()

const windowDays = ref<HouseholdOverviewWindowDays>(7)
const overview = ref<HouseholdOverview | null>(null)
const isLoadingOverview = ref(false)
const overviewError = ref('')

const notificationPref = ref<NotificationPreferencesResponse | null>(null)
const health = ref<BackendHealthStatus | null>(null)
const healthLatencyMs = ref<number | null>(null)
const healthError = ref('')
const isProbingHealth = ref(false)
const isRefreshing = ref(false)

const grants = computed(() =>
  (notificationPref.value?.grants ?? []).map(item => ({
    ...item,
    availableCount: Math.max(0, Math.trunc(Number(item.availableCount) || 0))
  }))
)

const totalGrantCount = computed(() =>
  grants.value.reduce((sum, item) => sum + item.availableCount, 0)
)

const acceptedGrantCount = computed(() =>
  grants.value.filter(item => item.status === 'accepted').length
)

const grantsSubtext = computed(() => {
  if (grants.value.length === 0) return '查看与补充微信提醒推送额度'
  return `${acceptedGrantCount.value}/${grants.value.length} 类模板已授权`
})

const menuWithImageCount = computed(() => {
  if (!overview.value) return 0
  return Math.max(0, overview.value.menu.activeDishCount - overview.value.menu.missingImageCount)
})

const menuPhotoRate = computed(() => {
  const total = overview.value?.menu.activeDishCount ?? 0
  if (total <= 0) return 100
  return Math.round((menuWithImageCount.value / total) * 100)
})

const activitySummary = computed(() => {
  const counts = { order: 0, journal: 0, note: 0, review: 0 }
  for (const item of overview.value?.recentActivity ?? []) {
    if (item.domain in counts) {
      counts[item.domain] += 1
    }
  }
  const total = counts.order + counts.journal + counts.note + counts.review
  return { counts, total }
})

const activityLegend = computed(() => [
  { key: 'order', label: '订单', tone: 'primary', count: activitySummary.value.counts.order },
  { key: 'journal', label: '时光', tone: 'accent', count: activitySummary.value.counts.journal },
  { key: 'note', label: '备忘', tone: 'soft', count: activitySummary.value.counts.note },
  { key: 'review', label: '评价', tone: 'warn', count: activitySummary.value.counts.review }
])

const activitySegments = computed(() => {
  const total = activitySummary.value.total
  if (total <= 0) return []
  return activityLegend.value
    .filter(item => item.count > 0)
    .map(item => ({
      ...item,
      pct: Math.max(6, Math.round((item.count / total) * 100))
    }))
})

const medicineStatus = computed(() => {
  if (!overview.value) {
    return { label: '加载中', badgeClass: '', hint: '同步小药箱状态' }
  }
  const { lowStockCount, purchaseNeededCount } = overview.value.health.medicines
  if (purchaseNeededCount > 0) {
    return { label: '需补货', badgeClass: 'adm-badge--danger', hint: `${purchaseNeededCount} 种药品建议补货` }
  }
  if (lowStockCount > 0) {
    return { label: '库存偏低', badgeClass: 'adm-badge--primary', hint: `${lowStockCount} 种药品库存偏低` }
  }
  return { label: '库存充足', badgeClass: 'adm-badge--accent', hint: '暂无低库存或补货项' }
})

const cycleSummary = computed(() =>
  overview.value?.health.cycle.summary?.trim() ||
  overview.value?.health.cycle.primaryReminder?.trim() ||
  '暂无健康周期摘要'
)

const healthBadgeClass = computed(() => {
  if (healthError.value) return 'adm-badge--danger'
  if (health.value?.status === 'ok') return 'adm-badge--accent'
  return ''
})

const healthBadgeText = computed(() => {
  if (isProbingHealth.value) return '探测中'
  if (healthError.value) return '服务异常'
  if (health.value?.status === 'ok') {
    return healthLatencyMs.value !== null ? `在线 · ${healthLatencyMs.value}ms` : '在线'
  }
  return '待探测'
})

const healthShortText = computed(() => {
  if (isProbingHealth.value) return '探测中'
  if (healthError.value) return '异常'
  if (health.value?.status === 'ok') return '正常'
  return '查看'
})

const backendVersionShort = computed(() => {
  if (!health.value?.version) return isProbingHealth.value ? '获取中…' : '—'
  return `v${health.value.version}`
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
    overviewError.value = error instanceof Error ? error.message : '加载运营概览失败'
  } finally {
    isLoadingOverview.value = false
  }
}

async function loadGrants () {
  if (!authStore.accessToken) return
  try {
    const pref = await getNotificationPreferences(authStore.accessToken)
    notificationPref.value = pref
    rememberSubscriptionGrants(pref.grants, authStore.accessToken)
  } catch {
    // 子页展示具体错误，总览静默降级
  }
}

async function probeHealth () {
  isProbingHealth.value = true
  healthError.value = ''
  const startedAt = Date.now()
  try {
    health.value = await getBackendHealth()
    healthLatencyMs.value = Math.max(1, Date.now() - startedAt)
  } catch (error) {
    healthError.value = error instanceof Error ? error.message : '服务探测失败'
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

function openRoute (url: string) {
  triggerLightHaptic()
  if (url === ORDERS_ROUTE) {
    void switchPrimaryTab(ORDERS_ROUTE)
    return
  }
  Taro.navigateTo({ url })
}

function openActivityPage (tab: 'attention' | 'activity') {
  openRoute(`${ADMIN_OPS_ACTIVITY_ROUTE}?windowDays=${windowDays.value}&tab=${tab}`)
}
</script>

<style lang="scss">
.ops-window {
  margin-right: 12rpx;
}

.ops-inline-hint {
  padding: 18rpx 0;
  color: var(--text-tertiary);
  font-size: 23rpx;
  text-align: center;
}

.ops-error-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
</style>
