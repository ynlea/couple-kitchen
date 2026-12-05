<template>
  <page-shell show-back back-title="管理中心" :back-fallback-url="PROFILE_ROUTE">
    <view class="ah-page">
      <!-- 小家经营概览卡 -->
      <view class="ah-overview journal-card">
        <view class="ah-overview__head">
          <view class="ah-overview__title-wrap">
            <text class="ah-overview__title">{{ overviewTitle }}</text>
            <text class="ah-overview__sub">
              {{
                overview && overview.menu.missingImageCount > 0
                  ? `还有 ${overview.menu.missingImageCount} 道菜待补图`
                  : '菜单与日常数据实时同步'
              }}
            </text>
          </view>
          <view class="ah-window-tabs">
            <button
              :class="['ah-window-tab', { 'ah-window-tab--active': windowDays === 7 }]"
              @tap="switchWindowDays(7)"
            >
              7天
            </button>
            <button
              :class="['ah-window-tab', { 'ah-window-tab--active': windowDays === 30 }]"
              @tap="switchWindowDays(30)"
            >
              30天
            </button>
          </view>
        </view>

        <view v-if="isLoading && !overview" class="ah-overview__skeleton">
          <view v-for="idx in 4" :key="idx" class="skeleton-block ah-overview__skel-cell" />
        </view>

        <view v-else-if="loadError && !overview" class="ah-error-inline">
          <text class="ah-error-inline__text">{{ loadError }}</text>
          <button class="ah-error-inline__btn" hover-class="ah-btn--pressed" @tap="loadOverview">
            重试
          </button>
        </view>

        <view v-else-if="overview" class="ah-stats-grid">
          <view class="ah-stat" @tap="openRoute(ADMIN_DISHES_ROUTE)">
            <text class="ah-stat__num ah-stat__num--accent">
              {{ overview.menu.visibleDishCount }}/{{ overview.menu.activeDishCount }}
            </text>
            <text class="ah-stat__label">在售菜品</text>
          </view>
          <view class="ah-stat" @tap="openRoute(ADMIN_CATEGORIES_ROUTE)">
            <text class="ah-stat__num">{{ overview.menu.activeCategoryCount }}</text>
            <text class="ah-stat__label">菜品分类</text>
          </view>
          <view class="ah-stat" @tap="openRoute(KITCHEN_ROUTE)">
            <text class="ah-stat__num">{{ overview.orders.openCount }}</text>
            <text class="ah-stat__label">进行中订单</text>
          </view>
          <view class="ah-stat" @tap="openRoute(KITCHEN_ROUTE)">
            <text class="ah-stat__num">{{ overview.orders.completedInWindow }}</text>
            <text class="ah-stat__label">近{{ windowDays }}天成单</text>
          </view>
        </view>
      </view>

      <!-- 小家日常维护 -->
      <view class="ah-section">
        <text class="ah-section__title">小家日常维护</text>
        <view class="ah-card-list journal-card">
          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_DISHES_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="hot-dish" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">菜品管理</text>
              <text class="ah-row__desc">新增改菜、手机传图与一键上下架</text>
            </view>
            <text v-if="overview" class="ah-row__pill ah-row__pill--primary">
              {{ overview.menu.visibleDishCount }} 在售
            </text>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_CATEGORIES_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="menu" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">分类管理</text>
              <text class="ah-row__desc">维护左侧菜品分类与上下排序</text>
            </view>
            <text v-if="overview" class="ah-row__pill">
              {{ overview.menu.activeCategoryCount }} 类
            </text>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_ARCHIVE_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="history-file" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">归档回收站</text>
              <text class="ah-row__desc">查看并一键恢复已归档的分类和菜品</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_OPEN_PLATFORM_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="key-change-password" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">开放平台密钥</text>
              <text class="ah-row__desc">创建、复制密钥与查看接口端点说明</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_OPS_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="clock" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">运营动态与状态</text>
              <text class="ah-row__desc">待处理提醒、近期动态、订阅额度与服务探测</text>
            </view>
            <text
              v-if="overview"
              :class="['ah-row__pill', { 'ah-row__pill--primary': overview.attention.length > 0 }]"
            >
              {{ overview.attention.length > 0 ? `${overview.attention.length} 待处理` : '正常' }}
            </text>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>
        </view>
      </view>

      <!-- 快捷操作 -->
      <button
        class="ah-quick-add"
        hover-class="ah-btn--pressed"
        @tap="openRoute(buildAdminDishEditorRoute())"
      >
        <line-icon name="plus" size="30rpx" />
        <text>快捷新增一道菜</text>
      </button>

      <!-- 平台管理员专属区域：普通用户完全不可见 -->
      <view v-if="isPlatformAdmin" class="ah-section">
        <view class="ah-section__head">
          <text class="ah-section__title">平台管理后台</text>
          <text class="ah-section__badge">管理员可见</text>
        </view>
        <view class="ah-card-list journal-card">
          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_PLATFORM_OVERVIEW_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="security-check" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">平台概览</text>
              <text class="ah-row__desc">查看全平台用户、家庭与活跃指标</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="user-family" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">用户管理</text>
              <text class="ah-row__desc">查看全平台用户与调整管理员角色</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="home-family" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">家庭管理</text>
              <text class="ah-row__desc">搜索家庭空间并查看成员与订单明细</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="note" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">更新公告管理</text>
              <text class="ah-row__desc">新建草稿、编辑内容、发布与撤回</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="ah-row" hover-class="ah-row--pressed" @tap="openRoute(ADMIN_PLATFORM_AUDIT_ROUTE)">
            <view class="ah-row__icon">
              <line-icon name="history-file" size="40rpx" />
            </view>
            <view class="ah-row__body">
              <text class="ah-row__title">审计日志</text>
              <text class="ah-row__desc">按动作筛选追溯平台管理员操作流水</text>
            </view>
            <line-icon class="ah-row__arrow" name="arrow-right" size="26rpx" />
          </button>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import {
  ADMIN_ARCHIVE_ROUTE,
  ADMIN_CATEGORIES_ROUTE,
  ADMIN_DISHES_ROUTE,
  ADMIN_OPEN_PLATFORM_ROUTE,
  ADMIN_OPS_ROUTE,
  ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE,
  ADMIN_PLATFORM_AUDIT_ROUTE,
  ADMIN_PLATFORM_HOUSEHOLDS_ROUTE,
  ADMIN_PLATFORM_OVERVIEW_ROUTE,
  ADMIN_PLATFORM_USERS_ROUTE,
  KITCHEN_ROUTE,
  PROFILE_ROUTE,
  buildAdminDishEditorRoute
} from '../../constants/navigation'
import { getAdminHouseholdOverview } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type { HouseholdOverview, HouseholdOverviewWindowDays } from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'

const authStore = useAuthStore()
const windowDays = ref<HouseholdOverviewWindowDays>(7)
const overview = ref<HouseholdOverview | null>(null)
const isLoading = ref(false)
const loadError = ref('')

const isPlatformAdmin = computed(() => authStore.user?.platformRole === 'admin')
const overviewTitle = computed(() =>
  overview.value?.household.name?.trim() || authStore.household?.name?.trim() || '我们的小家'
)

useDidShow(() => {
  void loadOverview()
})

async function loadOverview () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    // 每次进入管理中心静默刷新一次会话，确保管理员角色与家庭名称始终与后端同步
    const [, nextOverview] = await Promise.all([
      authStore.bootstrap({ force: true }).catch(() => undefined),
      getAdminHouseholdOverview(authStore.accessToken, windowDays.value)
    ])
    overview.value = nextOverview
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载小家概览失败'
  } finally {
    isLoading.value = false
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
  Taro.navigateTo({ url })
}
</script>

<style lang="scss">
.ah-window-tab::after,
.ah-error-inline__btn::after,
.ah-row::after,
.ah-quick-add::after {
  border: 0;
}

.ah-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.ah-page {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 16rpx 28rpx calc(36rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.ah-overview {
  padding: 22rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.ah-overview__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.ah-overview__title-wrap {
  min-width: 0;
  flex: 1;
}

.ah-overview__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ah-overview__sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.ah-window-tabs {
  display: inline-flex;
  flex-shrink: 0;
  gap: 4rpx;
  padding: 4rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
}

.ah-window-tab {
  display: inline-flex;
  height: 44rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1;
}

.ah-window-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.ah-overview__skeleton,
.ah-stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 18rpx;
}

.ah-overview__skel-cell {
  height: 104rpx;
  border-radius: 18rpx;
}

.ah-stat {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
}

.ah-stat__num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.ah-stat__num--accent {
  color: var(--primary-strong);
}

.ah-stat__label {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.ah-error-inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 16rpx;
  padding: 14rpx 16rpx;
  border: 1rpx dashed var(--border-strong);
  border-radius: 16rpx;
  background: var(--danger-bg);
}

.ah-error-inline__text {
  min-width: 0;
  flex: 1;
  color: var(--danger);
  font-size: 21rpx;
}

.ah-error-inline__btn {
  display: inline-flex;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 20rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.ah-section {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.ah-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6rpx;
}

.ah-section__title {
  padding: 0 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 700;
}

.ah-section__head .ah-section__title {
  padding: 0;
}

.ah-section__badge {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
}

.ah-card-list {
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.ah-row {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 16rpx;
  margin: 0;
  padding: 22rpx 20rpx;
  border-radius: 0;
  background: transparent;
  line-height: 1.3;
  text-align: left;
}

.ah-row + .ah-row::before {
  content: '';
  position: absolute;
  top: 0;
  right: 20rpx;
  left: 96rpx;
  height: 1rpx;
  background: var(--border-soft);
}

.ah-row--pressed {
  background: var(--paper-warm);
}

.ah-row__icon {
  display: flex;
  width: 62rpx;
  height: 62rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.ah-row__body {
  min-width: 0;
  flex: 1;
}

.ah-row__title {
  display: block;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.ah-row__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.ah-row__pill {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 600;
}

.ah-row__pill--primary {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-body);
  font-weight: 700;
}

.ah-row__arrow {
  flex-shrink: 0;
  opacity: 0.5;
}

.ah-quick-add {
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}
</style>
