<template>
  <page-shell>
    <view class="admin-container">
      <button class="back-btn" @tap="goBack">
        <line-icon name="arrow-left" size="36rpx" :stroke-width="2" />
        <text>返回</text>
      </button>

      <view class="admin-tabs">
        <button
          v-for="status in statuses"
          :key="status"
          class="admin-tab"
          :class="{ 'admin-tab--active': status === activeStatus }"
          @tap="activeStatus = status"
        >
          {{ statusLabels[status] }}({{ orderStore.kitchenCounts[status] }})
        </button>
      </view>

      <view class="admin-list">
        <order-card
          v-for="order in visibleOrders"
          :key="order.id"
          :order="order"
          :status="activeStatus"
          @advance="advanceOrder"
        />
        <view v-if="visibleOrders.length === 0" class="admin-empty">
          <line-icon name="note" size="64rpx" />
          <text>{{ emptyText }}</text>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import OrderCard from '../../components/order-card/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { useOrderStore } from '../../stores/orders'
import type { KitchenStatus } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const orderStore = useOrderStore()
const statuses: KitchenStatus[] = ['pending', 'cooking', 'done']
const activeStatus = ref<KitchenStatus>('pending')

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

async function loadOrders () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await orderStore.loadOrders()
  } catch {
    Taro.showToast({
      title: '订单加载失败',
      icon: 'none'
    })
  }
}

async function advanceOrder (orderId: string) {
  const currentStatus = activeStatus.value

  try {
    await orderStore.advanceOrder(orderId)
    if (currentStatus === 'pending') {
      activeStatus.value = 'cooking'
    } else if (currentStatus === 'cooking') {
      activeStatus.value = 'done'
    }
  } catch {
    Taro.showToast({
      title: '更新失败',
      icon: 'none'
    })
  }
}

function goBack () {
  const pages = Taro.getCurrentPages()
  if (pages.length > 1) {
    Taro.navigateBack()
    return
  }

  Taro.redirectTo({ url: '/pages/profile/index' })
}
</script>

<style lang="scss">
.admin-container {
  min-height: calc(100vh - 88rpx);
  padding-top: 88rpx;
}

.back-btn {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 32rpx;
  color: var(--primary);
  font-size: 28rpx;
}

.admin-tabs {
  display: flex;
  background: var(--surface);
  border-bottom: 2rpx solid var(--border);
}

.admin-tab {
  flex: 1;
  padding: 24rpx 0;
  border-bottom: 4rpx solid transparent;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.admin-tab--active {
  border-bottom-color: var(--primary);
  color: var(--primary);
  font-weight: 600;
}

.admin-list {
  padding: 24rpx 32rpx;
}

.admin-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 80rpx 32rpx;
  color: var(--text-muted);
  font-size: 26rpx;
}
</style>
