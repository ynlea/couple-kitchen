<template>
  <page-shell current-tab="orders" :scrollable="false">
    <view class="orders-page">
      <view class="orders-toolbar">
        <view class="orders-search">
          <line-icon class="orders-search__icon" name="search" size="36rpx" />
          <input
            v-model="searchKeyword"
            class="orders-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜索订单号、菜品或日期"
          />
        </view>

        <view class="orders-tabs" role="tablist" aria-label="订单筛选">
          <view
            v-for="tab in ORDER_LIST_TABS"
            :key="tab.key"
            class="orders-tab"
            :class="{ 'orders-tab--active': activeView === tab.key }"
            role="tab"
            :aria-selected="activeView === tab.key"
            @tap="activeView = tab.key"
          >
            <text>{{ tab.label }}</text>
            <text class="orders-tab__count">{{ getTabCount(tab.key) }}</text>
            <line-icon
              v-if="activeView === tab.key"
              class="orders-tab__divider"
              name="deco-divider"
              size="82rpx"
            />
          </view>
        </view>
      </view>

      <view class="orders-content">
        <scroll-view
          :scroll-y="true"
          :enable-flex="true"
          class="orders-list"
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

            <view v-else-if="showInitialLoading" class="orders-state">
              <view class="orders-state__loader" />
              <text class="orders-state__title">正在整理订单</text>
              <text class="orders-state__desc">请稍候</text>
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
  padding: 24rpx 32rpx 0;
  background: var(--bg);
  border-bottom: 2rpx solid var(--border);
}

.orders-search {
  display: flex;
  height: 76rpx;
  align-items: center;
  gap: 14rpx;
  padding: 0 22rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--card);
  box-shadow: var(--shadow-sm);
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

.orders-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 12rpx;
}

.orders-tab {
  position: relative;
  display: flex;
  min-width: 0;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  font-weight: 600;
}

.orders-tab::after {
  content: none;
}

.orders-tab--active {
  color: var(--text);
  font-weight: 750;
}

.orders-tab__count {
  color: var(--text-muted);
  font-size: 20rpx;
  font-weight: 600;
}

.orders-tab--active .orders-tab__count {
  color: var(--primary-strong);
}

.orders-tab__divider {
  position: absolute;
  bottom: -4rpx;
  left: 50%;
  opacity: 0.72;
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
  gap: 16rpx;
  padding: 24rpx 32rpx 40rpx;
}

.orders-refresh-error {
  display: flex;
  min-height: 78rpx;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 14rpx 18rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx;
  background: var(--primary-bg);
}

.orders-refresh-error__title,
.orders-refresh-error__desc {
  display: block;
}

.orders-refresh-error__title {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.orders-refresh-error__desc {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.orders-refresh-error__action,
.orders-state__action {
  flex-shrink: 0;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.orders-refresh-error__action {
  min-width: 100rpx;
  height: 56rpx;
  line-height: 54rpx;
}

.orders-state {
  display: flex;
  min-height: 420rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 56rpx 38rpx;
  color: var(--text-muted);
  text-align: center;
}

.orders-state__loader {
  width: 58rpx;
  height: 58rpx;
  border: 5rpx solid var(--border);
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
  font-weight: 750;
}

.orders-state__desc {
  max-width: 480rpx;
  margin-top: 12rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.orders-state__action {
  min-width: 192rpx;
  height: 72rpx;
  margin-top: 28rpx;
  line-height: 70rpx;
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
