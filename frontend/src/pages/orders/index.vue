<template>
  <page-shell current-tab="orders" :scrollable="false">
    <view class="orders-page">
      <view class="orders-toolbar">
        <view class="orders-search">
          <line-icon class="orders-search__icon" name="search" size="32rpx" />
          <input
            v-model="searchKeyword"
            class="orders-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜索订单号、菜品或日期"
          />
          <view
            v-if="searchKeyword"
            class="orders-search__clear"
            aria-label="清空搜索"
            role="button"
            @tap="clearSearch"
          >
            <line-icon name="close" size="22rpx" />
          </view>
        </view>

        <view class="orders-tabs" role="tablist" aria-label="订单筛选">
          <view
            v-for="tab in ORDER_LIST_TABS"
            :key="tab.key"
            class="orders-tab"
            :class="{ 'orders-tab--active': activeView === tab.key }"
            role="tab"
            :aria-selected="activeView === tab.key"
            @tap="selectTab(tab.key)"
          >
            <text>{{ tab.label }}</text>
            <text class="orders-tab__count">{{ getTabCount(tab.key) }}</text>
            <view v-if="activeView === tab.key" class="orders-tab__indicator" />
          </view>
        </view>
      </view>

      <view class="orders-content">
        <scroll-view
          :scroll-y="true"
          :enable-flex="true"
          :refresher-enabled="!isGuestMode"
          :refresher-triggered="isPullRefreshing"
          refresher-background="transparent"
          class="orders-list"
          @refresherrefresh="handlePullRefresh"
        >
          <view class="orders-list__content">
            <view v-if="requestError && orderList.length > 0" class="orders-refresh-error">
              <view>
                <text class="orders-refresh-error__title">刷新失败</text>
                <text class="orders-refresh-error__desc">当前显示上次加载的订单</text>
              </view>
              <button class="orders-refresh-error__action" :disabled="isRefreshing" @tap="refreshOrders">
                {{ isRefreshing ? '加载中' : '重试' }}
              </button>
            </view>

            <view v-if="isGuestMode" class="orders-state">
              <line-icon name="deco-cluster" size="92rpx" />
              <text class="orders-state__title">记录你们的每一餐</text>
              <text class="orders-state__desc">登录后，点过的每顿饭都会自动记在这里，还能互相评价</text>
              <button class="orders-state__action" @tap="handleGuestLogin">微信登录</button>
            </view>

            <view v-else-if="showInitialLoading" class="orders-skeleton">
              <view v-for="idx in 3" :key="idx" class="orders-skeleton__card journal-card">
                <view class="skeleton-block orders-skeleton__media" />
                <view class="orders-skeleton__body">
                  <view class="skeleton-block orders-skeleton__line orders-skeleton__line--head" />
                  <view class="skeleton-block orders-skeleton__line orders-skeleton__line--date" />
                  <view class="skeleton-block orders-skeleton__line orders-skeleton__line--dishes" />
                  <view class="skeleton-block orders-skeleton__line orders-skeleton__line--foot" />
                </view>
              </view>
            </view>

            <view v-else-if="showBlockingError" class="orders-state">
              <line-icon name="info" size="74rpx" />
              <text class="orders-state__title">订单加载失败</text>
              <text class="orders-state__desc">网络可能开了小差，请重新加载</text>
              <button class="orders-state__action" :disabled="isRefreshing" @tap="refreshOrders">
                {{ isRefreshing ? '加载中' : '重新加载' }}
              </button>
            </view>

            <view v-else-if="emptyState" class="orders-state">
              <line-icon name="deco-cluster" size="92rpx" />
              <text class="orders-state__title">{{ emptyState.title }}</text>
              <text class="orders-state__desc">{{ emptyState.description }}</text>
            </view>

            <template v-else>
              <order-summary-item
                v-for="order in visibleOrders"
                :key="order.id"
                :order="order"
                :pending-review-count="getPendingReviewItemCount(order)"
                @open="openOrderDetail"
              />
            </template>
          </view>
        </scroll-view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import OrderSummaryItem from '../../components/order-summary-item/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { buildOrderDetailRoute, ORDERS_ROUTE } from '../../constants/navigation'
import {
  ORDER_LIST_TABS,
  type OrderListTabKey
} from '../../constants/orders'
import { useAuthStore } from '../../stores/auth'
import { useOrderStore } from '../../stores/orders'
import { usePageSessionStore } from '../../stores/page-session'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { requireLogin } from '../../utils/require-login'
import { syncCustomTabBar } from '../../utils/navigation'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { triggerLightHaptic } from '../../utils/haptics'
import {
  getOrderSearchText,
  getPendingReviewItemCount,
  isOrderPendingReview
} from '../../utils/order-view'

interface EmptyStateContent {
  title: string
  description: string
}

const orderStore = useOrderStore()
const authStore = useAuthStore()
const pageSessionStore = usePageSessionStore()
const restoredPageState = pageSessionStore.get(ORDERS_ROUTE)
// 游客态:不请求订单数据,展示功能介绍空态
const isGuestMode = computed(() => !authStore.isAuthenticated)
const searchKeyword = ref(restoredPageState.search ?? '')
const activeView = ref<OrderListTabKey>(restoredPageState.filter === 'pending-review' ? 'pending-review' : 'all')
const requestError = ref(false)
const isRefreshing = ref(false)
const isPullRefreshing = ref(false)

const orderList = computed(() => orderStore.runtimeOrders)
const pendingOrders = computed(() => orderList.value.filter(isOrderPendingReview))
const activeTabOrders = computed(() => {
  return activeView.value === 'pending-review' ? pendingOrders.value : orderList.value
})
const normalizedSearchKeyword = computed(() => searchKeyword.value.trim().toLocaleLowerCase())
const visibleOrders = computed(() => {
  const keyword = normalizedSearchKeyword.value
  if (!keyword) return activeTabOrders.value
  return activeTabOrders.value.filter(order => getOrderSearchText(order).includes(keyword))
})
const showInitialLoading = computed(() => isRefreshing.value && orderList.value.length === 0)
const showBlockingError = computed(() => requestError.value && orderList.value.length === 0)
const emptyState = computed<EmptyStateContent | null>(() => {
  if (showInitialLoading.value || showBlockingError.value || visibleOrders.value.length > 0) return null

  if (orderList.value.length === 0) {
    return {
      title: '还没有订单',
      description: '从菜单提交后，这里会记录每一顿饭'
    }
  }

  if (normalizedSearchKeyword.value) {
    return {
      title: '没有找到相关订单',
      description: activeView.value === 'pending-review'
        ? '当前待评价订单中没有匹配结果'
        : '换个订单号、菜品或日期试试'
    }
  }

  if (activeView.value === 'pending-review') {
    return {
      title: '都评价完成了',
      description: '暂时没有需要评价的订单'
    }
  }

  return null
})

useDidShow(() => {
  syncCustomTabBar('orders')
  void loadOrders()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
  }
})

watch([searchKeyword, activeView], ([search, filter]) => {
  pageSessionStore.patch(ORDERS_ROUTE, { search, filter })
})

async function loadOrders (force = false) {
  if (isRefreshing.value) return

  isRefreshing.value = true
  requestError.value = false

  try {
    const allowed = await ensureMainPageAccess({ allowGuest: true })
    if (!allowed) return
    // 游客态不发任何鉴权请求
    if (isGuestMode.value) return

    await orderStore.loadOrders({ force })
  } catch {
    requestError.value = true
  } finally {
    isRefreshing.value = false
  }
}

function refreshOrders () {
  void loadOrders(true)
}

async function handlePullRefresh () {
  if (isGuestMode.value || isPullRefreshing.value) return
  isPullRefreshing.value = true
  triggerLightHaptic()
  try {
    await loadOrders(true)
  } finally {
    isPullRefreshing.value = false
  }
}

function clearSearch () {
  triggerLightHaptic()
  searchKeyword.value = ''
}

function selectTab (tabKey: OrderListTabKey) {
  if (activeView.value === tabKey) return
  triggerLightHaptic()
  activeView.value = tabKey
}

function handleGuestLogin () {
  void requireLogin('开始记录每一餐')
}

function getTabCount (tab: OrderListTabKey) {
  return tab === 'pending-review' ? pendingOrders.value.length : orderList.value.length
}

function openOrderDetail (orderId: string) {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildOrderDetailRoute(orderId) })
}
</script>

<style lang="scss">
.orders-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.orders-toolbar {
  position: relative;
  z-index: 3;
  flex-shrink: 0;
  padding: 20rpx 28rpx 0;
  background: transparent;
}

.orders-search {
  display: flex;
  height: 72rpx;
  align-items: center;
  gap: 12rpx;
  padding: 0 20rpx 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.orders-search__icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.orders-search__input {
  min-width: 0;
  height: 100%;
  flex: 1;
  color: var(--text);
  font-size: 25rpx;
}

.orders-search__clear {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.orders-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 12rpx;
  border-bottom: 1rpx solid var(--border-soft);
}

.orders-tab {
  position: relative;
  display: flex;
  min-width: 0;
  height: 78rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  font-weight: 500;
}

.orders-tab::after {
  content: none;
}

.orders-tab--active {
  color: var(--text);
  font-weight: 600;
}

.orders-tab__count {
  padding: 2rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-muted);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.orders-tab--active .orders-tab__count {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.orders-tab__indicator {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 48rpx;
  height: 6rpx;
  border-radius: 999rpx;
  background: var(--primary);
  pointer-events: none;
  transform: translateX(-50%);
}

.orders-content,
.orders-list {
  flex: 1;
  min-height: 0;
}

.orders-list {
  height: 100%;
}

.orders-list__content {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 24rpx 28rpx 40rpx;
}

.orders-refresh-error {
  display: flex;
  min-height: 78rpx;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 16rpx 20rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-control);
  background: var(--primary-bg);
}

.orders-refresh-error__title,
.orders-refresh-error__desc {
  display: block;
}

.orders-refresh-error__title {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
}

.orders-refresh-error__desc {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.orders-refresh-error__action {
  flex-shrink: 0;
  min-width: 108rpx;
  height: 56rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 54rpx;
}

.orders-skeleton {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.orders-skeleton__card {
  display: flex;
  gap: 22rpx;
  padding: 22rpx;
}

.orders-skeleton__media {
  width: 148rpx;
  height: 148rpx;
  flex-shrink: 0;
  border-radius: 18rpx;
}

.orders-skeleton__body {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 12rpx;
  padding-top: 4rpx;
}

.orders-skeleton__line {
  height: 22rpx;
}

.orders-skeleton__line--head {
  width: 60%;
  height: 28rpx;
}

.orders-skeleton__line--date {
  width: 42%;
}

.orders-skeleton__line--dishes {
  width: 88%;
}

.orders-skeleton__line--foot {
  width: 50%;
  margin-top: 6rpx;
}

.orders-state__action {
  flex-shrink: 0;
  min-width: 210rpx;
  height: 76rpx;
  margin-top: 28rpx;
  padding: 0 38rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 76rpx;
  box-shadow: var(--cta-shadow);
}

.orders-state {
  display: flex;
  min-height: 440rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 56rpx 38rpx;
  color: var(--text-muted);
  text-align: center;
}

.orders-state__loader {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: orders-loading 780ms linear infinite;
}

.orders-state__title,
.orders-state__desc {
  display: block;
}

.orders-state__title {
  margin-top: 24rpx;
  color: var(--text);
  font-size: 29rpx;
  font-weight: 600;
}

.orders-state__desc {
  max-width: 480rpx;
  margin-top: 12rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.6;
}

.orders-refresh-error__action[disabled],
.orders-state__action[disabled] {
  opacity: 0.56;
}

@keyframes orders-loading {
  to {
    transform: rotate(360deg);
  }
}
</style>
