<template>
  <page-shell
    show-back
    back-title="厨房管理"
    :back-fallback-url="PROFILE_ROUTE"
    :scrollable="false"
  >
    <view class="kitchen-page">
      <!-- 顶部厨房看板总览与状态切换 -->
      <view class="kitchen-top">
        <view class="kitchen-hero journal-card">
          <view class="washi-strip" />
          <view class="kitchen-hero__orb" />
          <view class="kitchen-hero__head">
            <view class="kitchen-hero__icon">
              <line-icon name="kitchen" size="52rpx" />
            </view>
            <view class="kitchen-hero__copy">
              <text class="kitchen-hero__title">今日厨房看板</text>
              <text class="kitchen-hero__desc">下拉刷新接单，点订单卡片可查看完整明细</text>
            </view>
            <button class="kitchen-shopping-btn" @tap="openShoppingList">
              <line-icon name="cart" size="26rpx" />
              <text>买菜</text>
              <text v-if="shoppingListStore.uncheckedCount > 0" class="kitchen-shopping-btn__badge">
                {{ shoppingListStore.uncheckedCount }}
              </text>
            </button>
          </view>

          <view class="kitchen-tabs">
            <button
              v-for="status in statuses"
              :key="status"
              class="kitchen-tab"
              :class="{ 'kitchen-tab--active': status === activeStatus }"
              @tap="selectStatus(status)"
            >
              <text>{{ statusLabels[status] }}</text>
              <text v-if="orderStore.kitchenCounts[status] > 0" class="kitchen-tab__count">
                {{ orderStore.kitchenCounts[status] }}
              </text>
            </button>
          </view>
        </view>
      </view>

      <!-- 支持下拉刷新的订单流 -->
      <scroll-view
        class="kitchen-scroll"
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isPullRefreshing"
        refresher-background="transparent"
        @refresherrefresh="handlePullRefresh"
      >
        <view class="kitchen-list">
          <order-card
            v-for="order in visibleOrders"
            :key="order.id"
            :order="order"
            :status="activeStatus"
            @advance="advanceOrder"
            @open="openOrderDetail"
          />

          <view v-if="visibleOrders.length === 0" class="kitchen-empty journal-card">
            <view class="washi-strip" />
            <line-icon name="note" size="76rpx" />
            <text class="kitchen-empty__title">{{ emptyText }}</text>
            <text class="kitchen-empty__desc">下拉刷新可随时查看新提交的点餐</text>
          </view>
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import OrderCard from '../../components/order-card/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { buildOrderDetailRoute, PROFILE_ROUTE, SHOPPING_LIST_ROUTE } from '../../constants/navigation'
import { useOrderStore } from '../../stores/orders'
import { useShoppingListStore } from '../../stores/shopping-list'
import type { KitchenStatus } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const orderStore = useOrderStore()
const shoppingListStore = useShoppingListStore()
const statuses: KitchenStatus[] = ['pending', 'cooking', 'done']
const activeStatus = ref<KitchenStatus>('pending')
const isPullRefreshing = ref(false)

const statusLabels: Record<KitchenStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成'
}

const visibleOrders = computed(() => orderStore.kitchenOrders[activeStatus.value])
const emptyText = computed(() => `暂无${statusLabels[activeStatus.value]}订单`)

useDidShow(() => {
  void loadOrders()
})

async function loadOrders (force = false) {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await Promise.all([
      orderStore.loadOrders({ force }),
      shoppingListStore.load({ force: true, silent: true }).catch(() => undefined)
    ])
  } catch {
    Taro.showToast({ title: '订单加载失败', icon: 'none' })
  }
}

async function handlePullRefresh () {
  if (isPullRefreshing.value) return
  isPullRefreshing.value = true
  triggerLightHaptic()
  try {
    await loadOrders(true)
  } finally {
    isPullRefreshing.value = false
  }
}

function selectStatus (status: KitchenStatus) {
  if (activeStatus.value === status) return
  triggerLightHaptic()
  activeStatus.value = status
}

function openOrderDetail (orderId: string) {
  triggerLightHaptic()
  Taro.navigateTo({ url: buildOrderDetailRoute(orderId) })
}

function openShoppingList () {
  triggerLightHaptic()
  Taro.navigateTo({ url: SHOPPING_LIST_ROUTE })
}

async function advanceOrder (orderId: string) {
  const currentStatus = activeStatus.value
  triggerLightHaptic()

  try {
    await orderStore.advanceOrder(orderId)
    triggerMediumHaptic()
    if (currentStatus === 'pending') {
      activeStatus.value = 'cooking'
      Taro.showToast({ title: '已接单，开始制作', icon: 'success' })
    } else if (currentStatus === 'cooking') {
      activeStatus.value = 'done'
      Taro.showToast({ title: '已标记做好', icon: 'success' })
    }
  } catch {
    Taro.showToast({ title: '更新失败，请重试', icon: 'none' })
  }
}
</script>

<style lang="scss">
.kitchen-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.kitchen-top {
  flex-shrink: 0;
  padding: 16rpx 28rpx 12rpx;
}

.kitchen-hero {
  position: relative;
  overflow: hidden;
  padding: 22rpx 22rpx 20rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.kitchen-hero__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 180rpx;
  height: 180rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.kitchen-hero__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.kitchen-hero__icon {
  display: flex;
  width: 74rpx;
  height: 74rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--card);
}

.kitchen-hero__copy {
  flex: 1;
  min-width: 0;
}

.kitchen-hero__title {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.kitchen-hero__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.kitchen-tabs {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8rpx;
  margin-top: 18rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.kitchen-tab {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  margin: 0;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1;
}

.kitchen-tab::after {
  border: 0;
}

.kitchen-tab--active {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-weight: 700;
  box-shadow: var(--cta-shadow);
}

.kitchen-tab__count {
  min-width: 28rpx;
  height: 28rpx;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 28rpx;
  text-align: center;
}

.kitchen-tab--active .kitchen-tab__count {
  background: rgba(255, 255, 255, 0.24);
  color: #fff;
}

.kitchen-scroll {
  min-height: 0;
  flex: 1;
}

.kitchen-list {
  padding: 8rpx 28rpx calc(48rpx + env(safe-area-inset-bottom));
}

.kitchen-empty {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 76rpx 32rpx 62rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.kitchen-empty__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.kitchen-empty__desc {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.kitchen-shopping-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 12rpx 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1;
}

.kitchen-shopping-btn__badge {
  min-width: 28rpx;
  height: 28rpx;
  padding: 0 7rpx;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: #ffffff;
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 28rpx;
  text-align: center;
}
</style>
