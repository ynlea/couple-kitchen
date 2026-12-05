<template>
  <page-shell show-back back-title="平台概览" :back-fallback-url="ADMIN_HUB_ROUTE">
    <template #headerAction>
      <button
        class="adm-header-pill"
        hover-class="adm-btn--pressed"
        :disabled="isLoading"
        @tap="loadOverview"
      >
        <line-icon name="refresh" size="24rpx" />
        <text>刷新</text>
      </button>
    </template>

    <view class="adm-page adm-stack">
      <view v-if="isLoading && !overview" class="adm-state journal-card">
        <view class="adm-icon-tray">
          <line-icon name="security-check" size="38rpx" />
        </view>
        <text class="adm-state__title">正在加载平台指标…</text>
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

      <template v-else-if="overview">
        <!-- 核心指标 + 活跃占比图 -->
        <view class="adm-hero journal-card">
          <view class="adm-card__head">
            <view class="adm-card__title-wrap">
              <view class="adm-icon-tray adm-icon-tray--sm">
                <line-icon name="security-check" size="30rpx" />
              </view>
              <view>
                <text class="adm-card__title">全平台运行总览</text>
                <text class="adm-card__sub">近 {{ overview.windowDays }} 天统计窗口</text>
              </view>
            </view>
            <text class="adm-badge adm-badge--primary">在线</text>
          </view>

          <view class="adm-metric-grid">
            <view class="adm-metric" @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">注册用户</text>
                <line-icon name="user-family" size="24rpx" />
              </view>
              <text class="adm-metric__num adm-metric__num--primary">{{ overview.userCount }}</text>
              <text class="adm-metric__sub">新增 +{{ overview.recentUsers }}</text>
            </view>

            <view class="adm-metric" @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">家庭空间</text>
                <line-icon name="home-family" size="24rpx" />
              </view>
              <text class="adm-metric__num adm-metric__num--primary">{{ overview.householdCount }}</text>
              <text class="adm-metric__sub">新增 +{{ overview.recentHouseholds }}</text>
            </view>

            <view class="adm-metric">
              <view class="adm-metric__head">
                <text class="adm-metric__label">近期点单</text>
                <line-icon name="orders" size="24rpx" />
              </view>
              <text class="adm-metric__num">{{ overview.recentOrderCount }}</text>
              <text class="adm-metric__sub">近 {{ overview.windowDays }} 天累计</text>
            </view>

            <view class="adm-metric">
              <view class="adm-metric__head">
                <text class="adm-metric__label">活跃家庭</text>
                <line-icon name="clock" size="24rpx" />
              </view>
              <text class="adm-metric__num adm-metric__num--accent">{{ overview.recentActiveHouseholdCount }}</text>
              <text class="adm-metric__sub">近期有订单记录</text>
            </view>
          </view>

          <view class="adm-chart-block">
            <view class="adm-chart-block__head">
              <text class="adm-chart-block__title">家庭空间活跃率</text>
              <text class="adm-chart-block__val">{{ activeHouseholdRate }}%</text>
            </view>
            <view class="adm-bar">
              <view
                v-if="activeHouseholdRate > 0"
                class="adm-bar__seg adm-bar__seg--accent"
                :style="{ width: `${activeHouseholdRate}%` }"
              />
              <view
                v-if="activeHouseholdRate < 100"
                class="adm-bar__seg adm-bar__seg--muted"
                :style="{ width: `${100 - activeHouseholdRate}%` }"
              />
            </view>
            <view class="adm-legend">
              <view class="adm-legend__item">
                <view class="adm-legend__dot adm-legend__dot--accent" />
                <text class="adm-legend__text">活跃 {{ overview.recentActiveHouseholdCount }}</text>
              </view>
              <view class="adm-legend__item">
                <view class="adm-legend__dot adm-legend__dot--primary" />
                <text class="adm-legend__text">总空间 {{ overview.householdCount }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 账户与权限统计 -->
        <view class="adm-card adm-card--compact journal-card">
          <view class="adm-kv-list">
            <view class="adm-kv-row">
              <text class="adm-kv-row__label">家庭成员关系总数</text>
              <text class="adm-kv-row__val">{{ overview.membershipCount }}</text>
            </view>
            <view class="adm-kv-row">
              <text class="adm-kv-row__label">平台管理员人数</text>
              <text class="adm-kv-row__val">{{ overview.dbAdminCount }}</text>
            </view>
          </view>
        </view>

        <!-- 平台管理入口 -->
        <view class="adm-section">
          <view class="adm-section__head">
            <text class="adm-section__title">快捷入口</text>
          </view>
          <view class="adm-nav-group journal-card">
            <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)">
              <view class="adm-icon-tray adm-icon-tray--sm">
                <line-icon name="user-family" size="30rpx" />
              </view>
              <view class="adm-nav-row__body">
                <text class="adm-nav-row__title">用户管理</text>
                <text class="adm-nav-row__sub">查看账号与平台角色</text>
              </view>
              <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
            </button>

            <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)">
              <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--accent">
                <line-icon name="home-family" size="30rpx" />
              </view>
              <view class="adm-nav-row__body">
                <text class="adm-nav-row__title">家庭管理</text>
                <text class="adm-nav-row__sub">查看空间与成员明细</text>
              </view>
              <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
            </button>

            <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE)">
              <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--warm">
                <line-icon name="note" size="30rpx" />
              </view>
              <view class="adm-nav-row__body">
                <text class="adm-nav-row__title">更新公告管理</text>
                <text class="adm-nav-row__sub">新建草稿、发布与撤回</text>
              </view>
              <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
            </button>

            <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_AUDIT_ROUTE)">
              <view class="adm-icon-tray adm-icon-tray--sm">
                <line-icon name="history-file" size="30rpx" />
              </view>
              <view class="adm-nav-row__body">
                <text class="adm-nav-row__title">审计日志</text>
                <text class="adm-nav-row__sub">追溯管理员操作记录</text>
              </view>
              <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
            </button>
          </view>
        </view>
      </template>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import {
  ADMIN_HUB_ROUTE,
  ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE,
  ADMIN_PLATFORM_AUDIT_ROUTE,
  ADMIN_PLATFORM_HOUSEHOLDS_ROUTE,
  ADMIN_PLATFORM_USERS_ROUTE
} from '../../constants/navigation'
import { getPlatformOverview } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type { PlatformOverview } from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic } from '../../utils/haptics'

const authStore = useAuthStore()
const overview = ref<PlatformOverview | null>(null)
const isLoading = ref(false)
const loadError = ref('')

const activeHouseholdRate = computed(() => {
  const total = overview.value?.householdCount ?? 0
  if (total <= 0) return 0
  return Math.min(100, Math.round(((overview.value?.recentActiveHouseholdCount ?? 0) / total) * 100))
})

useDidShow(() => {
  void loadOverview()
})

async function loadOverview () {
  const allowed = await ensurePlatformAdminAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    overview.value = await getPlatformOverview(authStore.accessToken)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载平台概览失败'
  } finally {
    isLoading.value = false
  }
}

function openRoute (url: string) {
  triggerLightHaptic()
  Taro.navigateTo({ url })
}
</script>
