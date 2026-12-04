<template>
  <page-shell show-back back-title="厨房管理" back-fallback-url="/pages/profile/index">
    <view class="kitchen-page">
      <!-- 状态 tabs -->
      <view class="kitchen-tabs-card journal-card">
        <view class="washi-strip" />
        <view class="kitchen-tabs">
          <button
            v-for="status in statuses"
            :key="status"
            class="kitchen-tab"
            :class="{ 'kitchen-tab--active': status === activeStatus }"
            @tap="activeStatus = status"
          >
            {{ statusLabels[status] }}({{ orderStore.kitchenCounts[status] }})
          </button>
        </view>
      </view>

      <view class="kitchen-list">
        <order-card
          v-for="order in visibleOrders"
          :key="order.id"
          :order="order"
          :status="activeStatus"
          @advance="advanceOrder"
        />
        <view v-if="visibleOrders.length === 0" class="kitchen-empty">
          <line-icon name="note" size="80rpx" />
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
</script>

<style lang="scss">
.kitchen-page {
  padding-top: 20rpx;
}

.kitchen-tabs-card {
  position: relative;
  overflow: hidden;
  margin: 0 32rpx;
  padding: 24rpx;
}

.kitchen-tabs {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 12rpx;
}

.kitchen-tab {
  flex: 1;
  min-width: 0;
  padding: 16rpx 0;
  border-radius: var(--radius-pill);
  color: var(--text-secondary);
  font-size: 24rpx;
  text-align: center;
  transition: background-color 180ms ease, color 180ms ease;
}

.kitchen-tab--active {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.kitchen-list {
  padding: 20rpx 32rpx 48rpx;
}

.kitchen-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 100rpx 32rpx;
  color: var(--text-muted);
  font-size: 26rpx;
  text-align: center;
}
</style>
