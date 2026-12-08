<template>
  <page-shell show-back back-title="管理中心" :back-fallback-url="PROFILE_ROUTE">
    <view class="adm-page adm-stack">
      <!-- 小家经营概览卡 -->
      <view class="adm-hero journal-card">
        <view class="adm-card__head">
          <view class="adm-card__title-wrap">
            <view class="adm-icon-tray adm-icon-tray--sm">
              <line-icon name="home-family" size="30rpx" />
            </view>
            <view class="ah-head-info">
              <text class="adm-card__title ah-title">{{ overviewTitle }}</text>
              <text class="adm-card__sub">
                {{
                  overview && overview.menu.missingImageCount > 0
                    ? `${overview.menu.missingImageCount} 道菜待配图`
                    : '小家菜单与日常状态'
                }}
              </text>
            </view>
          </view>

          <view class="adm-tabs adm-tabs--compact ah-window">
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
        </view>

        <view v-if="isLoading && !overview" class="adm-metric-grid">
          <view v-for="idx in 4" :key="idx" class="skeleton-block ah-skel-cell" />
        </view>

        <view v-else-if="loadError && !overview" class="ah-error-row">
          <text class="adm-error">{{ loadError }}</text>
          <button class="adm-btn adm-btn--sm adm-btn--primary" hover-class="adm-btn--pressed" @tap="loadOverview">
            重试
          </button>
        </view>

        <template v-else-if="overview">
          <view class="adm-metric-grid">
            <view class="adm-metric" @tap="openRoute(ADMIN_DISHES_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">在售菜品</text>
                <line-icon name="hot-dish" size="24rpx" />
              </view>
              <text class="adm-metric__num adm-metric__num--primary">
                {{ overview.menu.visibleDishCount }}/{{ overview.menu.activeDishCount }}
              </text>
            </view>

            <view class="adm-metric" @tap="openRoute(ADMIN_CATEGORIES_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">菜品分类</text>
                <line-icon name="menu" size="24rpx" />
              </view>
              <text class="adm-metric__num">{{ overview.menu.activeCategoryCount }}</text>
            </view>

            <view class="adm-metric" @tap="openRoute(KITCHEN_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">进行中订单</text>
                <line-icon name="orders" size="24rpx" />
              </view>
              <text class="adm-metric__num">{{ overview.orders.openCount }}</text>
            </view>

            <view class="adm-metric" @tap="openRoute(ADMIN_OPS_ROUTE)">
              <view class="adm-metric__head">
                <text class="adm-metric__label">近{{ windowDays }}天成单</text>
                <line-icon name="clock" size="24rpx" />
              </view>
              <text class="adm-metric__num adm-metric__num--accent">{{ overview.orders.completedInWindow }}</text>
            </view>
          </view>

          <view class="adm-chart-block" @tap="openRoute(ADMIN_DISHES_ROUTE)">
            <view class="adm-chart-block__head">
              <text class="adm-chart-block__title">菜单配图完成率</text>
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
          </view>
        </template>
      </view>

      <!-- 小家日常维护 -->
      <view class="adm-section">
        <view class="adm-section__head">
          <text class="adm-section__title">小家日常维护</text>
        </view>
        <view class="adm-nav-group journal-card">
          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_DISHES_ROUTE)">
            <view class="adm-icon-tray">
              <line-icon name="hot-dish" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">菜品管理</text>
              <text class="adm-nav-row__sub">新增编辑、菜谱维护与上下架</text>
            </view>
            <text v-if="overview" class="adm-badge adm-badge--primary">
              {{ overview.menu.visibleDishCount }} 在售
            </text>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_CATEGORIES_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--accent">
              <line-icon name="menu" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">分类管理</text>
              <text class="adm-nav-row__sub">维护左侧点菜分类与排序</text>
            </view>
            <text v-if="overview" class="adm-badge">
              {{ overview.menu.activeCategoryCount }} 类
            </text>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_ARCHIVE_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="history-file" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">归档回收站</text>
              <text class="adm-nav-row__sub">恢复已归档分类与菜品</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_OPEN_PLATFORM_ROUTE)">
            <view class="adm-icon-tray">
              <line-icon name="key-change-password" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">开放平台密钥</text>
              <text class="adm-nav-row__sub">密钥权限管理与 MCP 接入</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_OPS_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--accent">
              <line-icon name="clock" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">运营动态与状态</text>
              <text class="adm-nav-row__sub">动态看板、订阅额度与服务探测</text>
            </view>
            <text
              v-if="overview"
              :class="['adm-badge', overview.attention.length > 0 ? 'adm-badge--danger' : 'adm-badge--accent']"
            >
              {{ overview.attention.length > 0 ? `${overview.attention.length} 待办` : '正常' }}
            </text>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>
        </view>
      </view>

      <!-- 快捷操作 -->
      <button
        class="adm-cta"
        hover-class="adm-btn--pressed"
        @tap="openRoute(buildAdminDishEditorRoute())"
      >
        <line-icon name="plus" size="28rpx" />
        <text>快捷新增一道菜</text>
      </button>

      <!-- 平台管理员专属区域：普通用户不可见 -->
      <view v-if="isPlatformAdmin" class="adm-section">
        <view class="adm-section__head">
          <text class="adm-section__title">平台管理后台</text>
          <text class="adm-badge adm-badge--primary">管理员</text>
        </view>

        <!-- 共享与分享功能服务端开关（审核安全控制） -->
        <view class="adm-card journal-card ah-flag-card">
          <view class="adm-card__head">
            <view class="adm-card__title-wrap">
              <view :class="['adm-icon-tray', authStore.sharingEnabled ? 'adm-icon-tray--accent' : 'adm-icon-tray--warm']">
                <line-icon :name="authStore.sharingEnabled ? 'home-family' : 'security-check'" size="34rpx" />
              </view>
              <view>
                <text class="adm-card__title">共享与分享能力开关</text>
                <text class="adm-card__sub">
                  {{ sharingUpdatedAtLabel ? `最近更新：${sharingUpdatedAtLabel}` : '实时控制全端分享与小家邀请码入口' }}
                </text>
              </view>
            </view>
            <text :class="['adm-badge', authStore.sharingEnabled ? 'adm-badge--accent' : 'adm-badge--primary']">
              {{ authStore.sharingEnabled ? '已开启' : '审核安全态' }}
            </text>
          </view>

          <text class="ah-flag-desc">
            {{
              authStore.sharingEnabled
                ? '当前已开放菜谱微信分享、复制文字、创建/加入小家及家庭邀请码展示。提审前可一键关闭。'
                : '当前已隐藏菜谱分享、复制文字、创建/加入小家及家庭邀请码；新号登录将自动进入个人默认空间。'
            }}
          </text>

          <button
            :class="['adm-btn', authStore.sharingEnabled ? '' : 'adm-btn--solid', 'ah-flag-btn']"
            hover-class="adm-btn--pressed"
            :disabled="isTogglingSharing"
            @tap="handleToggleSharing"
          >
            <text>
              {{
                isTogglingSharing
                  ? '正在同步服务端…'
                  : (authStore.sharingEnabled ? '关闭开关（进入审核安全态）' : '开启共享与分享能力')
              }}
            </text>
          </button>
        </view>

        <view class="adm-nav-group journal-card">
          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_OVERVIEW_ROUTE)">
            <view class="adm-icon-tray">
              <line-icon name="security-check" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">平台概览</text>
              <text class="adm-nav-row__sub">全平台用户、家庭与活跃指标</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_USERS_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--accent">
              <line-icon name="user-family" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">用户管理</text>
              <text class="adm-nav-row__sub">账号查询、权限与安全管控</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_HOUSEHOLDS_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="home-family" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">家庭管理</text>
              <text class="adm-nav-row__sub">检索家庭空间与成员明细</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE)">
            <view class="adm-icon-tray">
              <line-icon name="note" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">更新公告管理</text>
              <text class="adm-nav-row__sub">版本草稿、发布与撤回</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
          </button>

          <button class="adm-nav-row" hover-class="adm-row--pressed" @tap="openRoute(ADMIN_PLATFORM_AUDIT_ROUTE)">
            <view class="adm-icon-tray adm-icon-tray--accent">
              <line-icon name="history-file" size="34rpx" />
            </view>
            <view class="adm-nav-row__body">
              <text class="adm-nav-row__title">审计日志</text>
              <text class="adm-nav-row__sub">按操作类型追溯管理流水</text>
            </view>
            <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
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
import {
  getAdminHouseholdOverview,
  getPlatformFeatureFlags,
  updatePlatformFeatureFlags
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type { HouseholdOverview, HouseholdOverviewWindowDays } from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'

const authStore = useAuthStore()
const windowDays = ref<HouseholdOverviewWindowDays>(7)
const overview = ref<HouseholdOverview | null>(null)
const isLoading = ref(false)
const loadError = ref('')
const isTogglingSharing = ref(false)
const sharingUpdatedAt = ref<string | null>(null)

const isPlatformAdmin = computed(() => authStore.user?.platformRole === 'admin')
const sharingUpdatedAtLabel = computed(() => {
  if (!sharingUpdatedAt.value) return ''
  const date = new Date(sharingUpdatedAt.value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
})
const overviewTitle = computed(() =>
  overview.value?.household.name?.trim() || authStore.household?.name?.trim() || '我们的小家'
)

const menuPhotoRate = computed(() => {
  const total = overview.value?.menu.activeDishCount ?? 0
  if (total <= 0) return 100
  const withImg = Math.max(0, total - (overview.value?.menu.missingImageCount ?? 0))
  return Math.round((withImg / total) * 100)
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
    // 每次进入管理中心静默刷新一次会话，确保管理员角色与家庭名称始终与后端同步
    const [, nextOverview] = await Promise.all([
      authStore.bootstrap({ force: true }).catch(() => undefined),
      getAdminHouseholdOverview(authStore.accessToken, windowDays.value)
    ])
    overview.value = nextOverview

    if (authStore.user?.platformRole === 'admin' && authStore.accessToken) {
      void getPlatformFeatureFlags(authStore.accessToken)
        .then(flags => {
          authStore.setSharingEnabled(flags.sharingEnabled)
          sharingUpdatedAt.value = flags.updatedAt
        })
        .catch(() => undefined)
    }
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

async function handleToggleSharing () {
  if (!authStore.accessToken || isTogglingSharing.value) return
  triggerLightHaptic()
  const nextEnabled = !authStore.sharingEnabled
  isTogglingSharing.value = true
  try {
    const result = await updatePlatformFeatureFlags(authStore.accessToken, nextEnabled)
    authStore.setSharingEnabled(result.sharingEnabled)
    sharingUpdatedAt.value = result.updatedAt
    Taro.showToast({
      title: result.sharingEnabled ? '已开启共享与分享' : '已切回审核安全态',
      icon: 'success'
    })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '切换失败',
      icon: 'none'
    })
  } finally {
    isTogglingSharing.value = false
  }
}
</script>

<style lang="scss">
.ah-head-info {
  min-width: 0;
  flex: 1;
}

.ah-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ah-window {
  flex-shrink: 0;
}

.ah-skel-cell {
  height: 112rpx;
  border-radius: var(--radius-control);
}

.ah-error-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.ah-flag-card {
  margin-bottom: 16rpx;
}

.ah-flag-desc {
  display: block;
  margin-top: 14rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.ah-flag-btn {
  width: 100%;
  margin-top: 18rpx;
}
</style>
