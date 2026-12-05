<template>
  <page-shell show-back back-title="待处理与动态" :back-fallback-url="ADMIN_OPS_ROUTE" :scrollable="false">
    <template #headerAction>
      <view class="adm-tabs adm-tabs--compact opa-window">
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
      <view class="adm-toolbar">
        <view class="adm-tabs">
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'attention' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('attention')"
          >
            待处理（{{ attentionItems.length }}）
          </button>
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'activity' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('activity')"
          >
            家庭动态（{{ allActivities.length }}）
          </button>
        </view>

        <scroll-view v-if="activeTab === 'activity'" :scroll-x="true" class="adm-chip-scroll">
          <view class="adm-chip-track">
            <button
              v-for="opt in DOMAIN_FILTERS"
              :key="opt.key"
              :class="['adm-chip', { 'adm-chip--active': domainFilter === opt.key }]"
              hover-class="adm-btn--pressed"
              @tap="setDomainFilter(opt.key)"
            >
              <text>{{ opt.label }}</text>
              <text class="adm-chip__count">{{ domainCountOf(opt.key) }}</text>
            </button>
          </view>
        </scroll-view>
      </view>

      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="adm-scroll"
        @refresherrefresh="handleRefresh"
      >
        <view class="adm-stack">
          <view v-if="isLoading && !overview" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="clock" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载记录…</text>
          </view>

          <view v-else-if="loadError && !overview" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadOverview">
              重新加载
            </button>
          </view>

          <!-- Tab 1: 待处理事项 -->
          <template v-else-if="activeTab === 'attention'">
            <view v-if="attentionItems.length === 0" class="adm-state journal-card">
              <view class="adm-icon-tray adm-icon-tray--accent">
                <line-icon name="check-done" size="38rpx" />
              </view>
              <text class="adm-state__title">暂无待处理事项</text>
              <text class="adm-state__desc">菜单、订单、备忘与小药箱状态均正常</text>
            </view>

            <view v-else class="adm-nav-group journal-card">
              <button
                v-for="item in attentionItems"
                :key="item.id"
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openAttentionTarget(item)"
              >
                <view :class="['adm-icon-tray adm-icon-tray--sm', item.severity === 'warn' ? '' : 'adm-icon-tray--accent']">
                  <line-icon :name="attentionIcon(item.domain)" size="30rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <view class="opa-row-head">
                    <text class="adm-nav-row__title">{{ item.title }}</text>
                  </view>
                  <text class="adm-nav-row__sub">{{ item.detail }}</text>
                </view>
                <text :class="['adm-badge', item.severity === 'warn' ? 'adm-badge--danger' : 'adm-badge--primary']">
                  {{ attentionDomainLabel(item.domain) }}
                </text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>
            </view>
          </template>

          <!-- Tab 2: 家庭动态时间轴 -->
          <template v-else>
            <view v-if="filteredActivities.length === 0" class="adm-state journal-card">
              <view class="adm-icon-tray">
                <line-icon name="journal-timeline" size="38rpx" />
              </view>
              <text class="adm-state__title">暂无对应动态</text>
              <text class="adm-state__desc">近 {{ windowDays }} 天内没有该分类记录</text>
            </view>

            <view v-else class="adm-timeline">
              <view
                v-for="act in filteredActivities"
                :key="act.id"
                class="adm-timeline__item"
                @tap="openActivityTarget(act)"
              >
                <view class="adm-timeline__rail">
                  <view :class="['adm-timeline__dot', `adm-timeline__dot--${activityTone(act.domain)}`]" />
                  <view class="adm-timeline__line" />
                </view>

                <view class="adm-timeline__body journal-card">
                  <view class="opa-act-top">
                    <view class="opa-act-domain">
                      <line-icon :name="activityIcon(act.domain)" size="24rpx" />
                      <text :class="['adm-badge', activityBadgeClass(act.domain)]">
                        {{ activityDomainLabel(act.domain) }}
                      </text>
                    </view>
                    <text class="opa-act-time">{{ formatRelativeTime(act.occurredAt) }}</text>
                  </view>
                  <text class="opa-act-title">{{ act.title }}</text>
                  <text v-if="act.detail" class="opa-act-detail">{{ act.detail }}</text>
                </view>
              </view>
            </view>
          </template>

          <view class="adm-spacer" />
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow, useLoad } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  ADMIN_DISHES_ROUTE,
  ADMIN_OPS_ROUTE,
  COUPLE_NOTES_ROUTE,
  JOURNAL_TIMELINE_ROUTE,
  KITCHEN_ROUTE,
  MEDICINE_PURCHASE_LIST_ROUTE,
  ORDERS_ROUTE
} from '../../constants/navigation'
import { getAdminHouseholdOverview } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type {
  HouseholdOverview,
  HouseholdOverviewActivityItem,
  HouseholdOverviewAttentionItem,
  HouseholdOverviewWindowDays
} from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { switchPrimaryTab } from '../../utils/navigation'

type DomainFilter = 'all' | HouseholdOverviewActivityItem['domain']

const DOMAIN_FILTERS: Array<{ key: DomainFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'order', label: '订单' },
  { key: 'journal', label: '时光' },
  { key: 'note', label: '备忘' },
  { key: 'review', label: '评价' }
]

const authStore = useAuthStore()

const windowDays = ref<HouseholdOverviewWindowDays>(7)
const activeTab = ref<'attention' | 'activity'>('attention')
const domainFilter = ref<DomainFilter>('all')
const overview = ref<HouseholdOverview | null>(null)
const isLoading = ref(false)
const loadError = ref('')
const isRefreshing = ref(false)

const attentionItems = computed(() => overview.value?.attention ?? [])
const allActivities = computed(() => overview.value?.recentActivity ?? [])
const filteredActivities = computed(() =>
  domainFilter.value === 'all'
    ? allActivities.value
    : allActivities.value.filter(item => item.domain === domainFilter.value)
)

useLoad((options) => {
  if (options?.windowDays === '30') {
    windowDays.value = 30
  }
  if (options?.tab === 'activity') {
    activeTab.value = 'activity'
  }
})

useDidShow(() => {
  void loadOverview()
})

async function loadOverview () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    overview.value = await getAdminHouseholdOverview(authStore.accessToken, windowDays.value)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载动态失败'
  } finally {
    isLoading.value = false
  }
}

async function handleRefresh () {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await loadOverview()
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

function switchTab (next: 'attention' | 'activity') {
  if (activeTab.value === next) return
  triggerLightHaptic()
  activeTab.value = next
}

function setDomainFilter (next: DomainFilter) {
  if (domainFilter.value === next) return
  triggerLightHaptic()
  domainFilter.value = next
}

function domainCountOf (key: DomainFilter) {
  if (key === 'all') return allActivities.value.length
  return allActivities.value.filter(item => item.domain === key).length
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

function attentionIcon (domain: HouseholdOverviewAttentionItem['domain']): IconName {
  const map: Record<HouseholdOverviewAttentionItem['domain'], IconName> = {
    menu: 'hot-dish',
    order: 'orders',
    note: 'note-journal',
    medicine: 'medicine-restock-reminder'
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

function activityIcon (domain: HouseholdOverviewActivityItem['domain']): IconName {
  const map: Record<HouseholdOverviewActivityItem['domain'], IconName> = {
    order: 'orders',
    journal: 'journal-timeline',
    note: 'note-journal',
    review: 'star'
  }
  return map[domain]
}

function activityTone (domain: HouseholdOverviewActivityItem['domain']) {
  const map: Record<HouseholdOverviewActivityItem['domain'], string> = {
    order: 'primary',
    journal: 'accent',
    note: 'soft',
    review: 'warn'
  }
  return map[domain]
}

function activityBadgeClass (domain: HouseholdOverviewActivityItem['domain']) {
  if (domain === 'journal') return 'adm-badge--accent'
  if (domain === 'review') return 'adm-badge--danger'
  if (domain === 'order') return 'adm-badge--primary'
  return ''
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
.opa-window {
  margin-right: 12rpx;
}

.opa-row-head {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.opa-act-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.opa-act-domain {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
}

.opa-act-time {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.opa-act-title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.4;
}

.opa-act-detail {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}
</style>
