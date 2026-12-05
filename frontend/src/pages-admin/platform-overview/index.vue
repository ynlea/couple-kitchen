<template>
  <page-shell show-back back-title="平台概览" :back-fallback-url="ADMIN_HUB_ROUTE">
    <template #headerAction>
      <button
        class="po-header-btn"
        hover-class="po-btn--pressed"
        :disabled="isLoading"
        @tap="loadOverview"
      >
        <line-icon name="refresh" size="26rpx" />
        <text class="po-header-btn__text">刷新</text>
      </button>
    </template>

    <view class="po-page">
      <view v-if="isLoading && !overview" class="po-state journal-card">
        <line-icon name="security-check" size="64rpx" />
        <text class="po-state__title">正在加载平台指标…</text>
      </view>

      <view v-else-if="loadError && !overview" class="po-state journal-card">
        <line-icon name="info" size="64rpx" />
        <text class="po-state__title">加载失败</text>
        <text class="po-state__desc">{{ loadError }}</text>
        <button class="po-state__btn" hover-class="po-btn--pressed" @tap="loadOverview">
          重新加载
        </button>
      </view>

      <template v-else-if="overview">
        <!-- 核心指标 2x2 -->
        <view class="po-hero journal-card">
          <view class="po-hero__head">
            <text class="po-hero__title">全平台运行总览</text>
            <text class="po-hero__badge">近 {{ overview.windowDays }} 天统计</text>
          </view>

          <view class="po-grid">
            <view class="po-metric" @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)">
              <text class="po-metric__num po-metric__num--accent">{{ overview.userCount }}</text>
              <text class="po-metric__label">注册用户</text>
              <text class="po-metric__sub">近 {{ overview.windowDays }} 天 +{{ overview.recentUsers }}</text>
            </view>

            <view class="po-metric" @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)">
              <text class="po-metric__num po-metric__num--accent">{{ overview.householdCount }}</text>
              <text class="po-metric__label">家庭空间</text>
              <text class="po-metric__sub">近 {{ overview.windowDays }} 天 +{{ overview.recentHouseholds }}</text>
            </view>

            <view class="po-metric">
              <text class="po-metric__num">{{ overview.recentOrderCount }}</text>
              <text class="po-metric__label">近期点单</text>
              <text class="po-metric__sub">统计窗口内新增</text>
            </view>

            <view class="po-metric">
              <text class="po-metric__num">{{ overview.recentActiveHouseholdCount }}</text>
              <text class="po-metric__label">活跃家庭</text>
              <text class="po-metric__sub">近 {{ overview.windowDays }} 天有点单</text>
            </view>
          </view>
        </view>

        <!-- 账户与权限统计 -->
        <view class="po-details journal-card">
          <view class="po-detail-row">
            <text class="po-detail-row__label">家庭成员关系总数</text>
            <text class="po-detail-row__value">{{ overview.membershipCount }}</text>
          </view>
          <view class="po-detail-row">
            <text class="po-detail-row__label">平台管理员人数</text>
            <text class="po-detail-row__value">{{ overview.dbAdminCount }}</text>
          </view>
        </view>

        <!-- 快捷入口 -->
        <view class="po-shortcuts">
          <button
            class="po-shortcut journal-card"
            hover-class="po-btn--pressed"
            @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)"
          >
            <text class="po-shortcut__title">用户管理</text>
            <text class="po-shortcut__desc">查看用户与角色管理</text>
          </button>
          <button
            class="po-shortcut journal-card"
            hover-class="po-btn--pressed"
            @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)"
          >
            <text class="po-shortcut__title">家庭管理</text>
            <text class="po-shortcut__desc">查看空间与成员明细</text>
          </button>
          <button
            class="po-shortcut journal-card"
            hover-class="po-btn--pressed"
            @tap="openRoute(ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE)"
          >
            <text class="po-shortcut__title">公告管理</text>
            <text class="po-shortcut__desc">新建、发布与撤回</text>
          </button>
          <button
            class="po-shortcut journal-card"
            hover-class="po-btn--pressed"
            @tap="openRoute(ADMIN_PLATFORM_AUDIT_ROUTE)"
          >
            <text class="po-shortcut__title">审计日志</text>
            <text class="po-shortcut__desc">追溯管理员操作流水</text>
          </button>
        </view>
      </template>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { ref } from 'vue'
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

<style lang="scss">
.po-header-btn {
  display: inline-flex;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  margin: 0 12rpx 0 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.po-header-btn__text {
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.po-header-btn::after,
.po-state__btn::after,
.po-shortcut::after {
  border: 0;
}

.po-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.po-page {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 16rpx 24rpx calc(36rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.po-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.po-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.po-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.po-state__btn {
  display: inline-flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.po-hero {
  padding: 22rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.po-hero__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.po-hero__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.po-hero__badge {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.po-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 18rpx;
}

.po-metric {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
}

.po-metric__num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 40rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.po-metric__num--accent {
  color: var(--primary-strong);
}

.po-metric__label {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.po-metric__sub {
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.po-details {
  padding: 8rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.po-detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 0;
}

.po-detail-row + .po-detail-row {
  border-top: 1rpx dashed var(--border-soft);
}

.po-detail-row__label {
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
}

.po-detail-row__value {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.po-shortcuts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.po-shortcut {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6rpx;
  margin: 0;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  text-align: left;
  box-shadow: var(--card-shadow-sm);
}

.po-shortcut__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.po-shortcut__desc {
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.35;
}
</style>
