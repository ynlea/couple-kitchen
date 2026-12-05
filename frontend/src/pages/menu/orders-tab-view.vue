<template>
  <page-shell current-tab="orders" page-title="订单" :embedded="true" :scrollable="false">
    <view class="orders-page">
      <view class="orders-toolbar">
        <view class="orders-top-row">
          <view class="orders-search">
            <line-icon class="orders-search__icon" name="search" size="30rpx" />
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
          <button
            v-if="!isGuestMode"
            class="orders-shopping-pill"
            hover-class="orders-shopping-pill--pressed"
            @tap="openShoppingList"
          >
            <line-icon name="cart" size="28rpx" />
            <text>买菜</text>
            <text v-if="shoppingListStore.uncheckedCount > 0" class="orders-shopping-pill__badge">
              {{ shoppingListStore.uncheckedCount }}
            </text>
          </button>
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
            <text class="orders-tab__label">{{ tab.label }}</text>
            <text v-if="getTabCount(tab.key) > 0" class="orders-tab__count">
              {{ getTabCount(tab.key) }}
            </text>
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

            <view v-if="isGuestMode" class="orders-state journal-card">
              <view class="washi-strip" />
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

            <view v-else-if="showBlockingError" class="orders-state journal-card">
              <view class="washi-strip" />
              <line-icon name="info" size="74rpx" />
              <text class="orders-state__title">订单加载失败</text>
              <text class="orders-state__desc">网络可能开了小差，请重新加载</text>
              <button class="orders-state__action" :disabled="isRefreshing" @tap="refreshOrders">
                {{ isRefreshing ? '加载中' : '重新加载' }}
              </button>
            </view>

            <view v-else-if="emptyState" class="orders-state journal-card">
              <view class="washi-strip" />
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
                @review="openFirstPendingReview"
                @reorder="handleReorder"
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
import { computed, onMounted, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import OrderSummaryItem from '../../components/order-summary-item/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import {
  buildOrderDetailRoute,
  buildOrderReviewRoute,
  MENU_ROUTE,
  ORDERS_ROUTE,
  SHOPPING_LIST_ROUTE
} from '../../constants/navigation'
import {
  ORDER_LIST_TABS,
  type OrderListTabKey
} from '../../constants/orders'
import { useAuthStore } from '../../stores/auth'
import { useCartStore } from '../../stores/cart'
import { useOrderStore } from '../../stores/orders'
import { usePageSessionStore } from '../../stores/page-session'
import { useShoppingListStore } from '../../stores/shopping-list'
import type { RuntimeOrder } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { switchPrimaryTab } from '../../utils/navigation'
import {
  getOrderSearchText,
  getPendingReviewItemCount,
  isOrderActive,
  isOrderPendingReview
} from '../../utils/order-view'
import { requireLogin } from '../../utils/require-login'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface EmptyStateContent {
  title: string
  description: string
}

const props = defineProps<{
  active: boolean
}>()

const orderStore = useOrderStore()
const authStore = useAuthStore()
const cartStore = useCartStore()
const pageSessionStore = usePageSessionStore()
const shoppingListStore = useShoppingListStore()
const restoredPageState = pageSessionStore.get(ORDERS_ROUTE)

const isGuestMode = computed(() => !authStore.isAuthenticated)
const searchKeyword = ref(restoredPageState.search ?? '')
const activeView = ref<OrderListTabKey>(resolveInitialTab(restoredPageState.filter))
const requestError = ref(false)
const isRefreshing = ref(false)
const isPullRefreshing = ref(false)

const orderList = computed(() => orderStore.runtimeOrders)
const activeOrders = computed(() => orderList.value.filter(isOrderActive))
const pendingOrders = computed(() => orderList.value.filter(isOrderPendingReview))
const activeTabOrders = computed(() => {
  if (activeView.value === 'active') return activeOrders.value
  if (activeView.value === 'pending-review') return pendingOrders.value
  return orderList.value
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
      description: '换个订单号、菜品名或日期再试试吧'
    }
  }

  if (activeView.value === 'active') {
    return {
      title: '暂时没有进行中的订单',
      description: '当前没有待接单或制作中的餐食'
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

let lastActivatedAt = 0

function activateView () {
  const now = Date.now()
  if (now - lastActivatedAt < 120) return
  lastActivatedAt = now
  void loadOrders()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
    void shoppingListStore.load({ force: true, silent: true }).catch(() => undefined)
  }
}

onMounted(() => {
  if (props.active) activateView()
})

watch(() => props.active, (next, prev) => {
  if (next && prev === false) activateView()
})

useDidShow(() => {
  if (props.active) activateView()
})

watch([searchKeyword, activeView], ([search, filter]) => {
  pageSessionStore.patch(ORDERS_ROUTE, { search, filter })
})

function resolveInitialTab (value?: string): OrderListTabKey {
  if (value === 'active' || value === 'pending-review') return value
  return 'all'
}

async function loadOrders (force = false) {
  if (isRefreshing.value) return

  isRefreshing.value = true
  requestError.value = false

  try {
    const allowed = await ensureMainPageAccess({ allowGuest: true })
    if (!allowed) return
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
  if (tab === 'active') return activeOrders.value.length
  if (tab === 'pending-review') return pendingOrders.value.length
  return orderList.value.length
}

function openOrderDetail (orderId: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildOrderDetailRoute(orderId) })
}

function openFirstPendingReview (order: RuntimeOrder) {
  const firstPending = order.items.find(item => item.review == null)
  if (!firstPending) {
    openOrderDetail(order.id)
    return
  }
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildOrderReviewRoute(order.id, firstPending.id) })
}

function openShoppingList () {
  triggerLightHaptic()
  Taro.navigateTo({ url: SHOPPING_LIST_ROUTE })
}

function handleReorder (order: RuntimeOrder) {
  const added = cartStore.addOrderItems(order.items)
  if (added <= 0) {
    Taro.showToast({ title: '这份订单没有可加入的菜品', icon: 'none' })
    return
  }
  triggerMediumHaptic()
  Taro.showToast({ title: `已加入 ${added} 份菜品到菜篮`, icon: 'success' })
  setTimeout(() => {
    void switchPrimaryTab(MENU_ROUTE)
  }, 450)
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
  padding: 8rpx 28rpx 14rpx;
  background: transparent;
}

.orders-top-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.orders-search {
  display: flex;
  flex: 1;
  min-width: 0;
  height: 74rpx;
  align-items: center;
  gap: 12rpx;
  padding: 0 20rpx 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.orders-shopping-pill {
  display: inline-flex;
  flex-shrink: 0;
  height: 74rpx;
  align-items: center;
  gap: 8rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1;
  box-shadow: var(--card-shadow-sm);
}

.orders-shopping-pill--pressed {
  opacity: 0.84;
}

.orders-shopping-pill__badge {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: #ffffff;
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 30rpx;
  text-align: center;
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
  width: 44rpx;
  height: 44rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.orders-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8rpx;
  margin-top: 16rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.orders-tab {
  display: flex;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border-radius: var(--radius-pill);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 600;
  transition: background-color 160ms ease, color 160ms ease;
}

.orders-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.orders-tab__count {
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 30rpx;
  text-align: center;
}

.orders-content {
  min-height: 0;
  flex: 1;
}

.orders-list {
  height: 100%;
}

.orders-list__content {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 8rpx 28rpx calc(var(--tab-height) + 40rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.orders-refresh-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 18rpx 22rpx;
  border: 1rpx solid var(--border);
  border-radius: 20rpx;
  background: var(--danger-bg);
}

.orders-refresh-error__title {
  display: block;
  color: var(--danger);
  font-size: 24rpx;
  font-weight: 700;
}

.orders-refresh-error__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.orders-refresh-error__action {
  display: flex;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.orders-refresh-error__action::after,
.orders-state__action::after {
  border: 0;
}

.orders-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  margin-top: 16rpx;
  padding: 68rpx 36rpx 56rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.orders-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.orders-state__desc {
  max-width: 460rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.orders-state__action {
  display: flex;
  height: 74rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 40rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.orders-skeleton {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.orders-skeleton__card {
  display: flex;
  gap: 20rpx;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
}

.orders-skeleton__media {
  width: 152rpx;
  height: 152rpx;
  flex-shrink: 0;
  border-radius: 20rpx;
}

.orders-skeleton__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14rpx;
}

.orders-skeleton__line {
  height: 24rpx;
  border-radius: 12rpx;
}

.orders-skeleton__line--head {
  width: 58%;
  height: 30rpx;
}

.orders-skeleton__line--date {
  width: 46%;
}

.orders-skeleton__line--dishes {
  width: 84%;
}

.orders-skeleton__line--foot {
  width: 38%;
  margin-top: auto;
}
</style>
