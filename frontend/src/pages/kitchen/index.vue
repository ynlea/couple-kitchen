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
          {{ statusLabels[status] }}({{ counts[status] }})
        </button>
      </view>

      <view class="admin-list">
        <order-card
          v-for="order in visibleOrders"
          :key="order.id"
          :order="order"
          :status="activeStatus"
        />
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import OrderCard from '../../components/order-card/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { getKitchenCounts, getKitchenOrders } from '../../services/orders'
import type { KitchenStatus } from '../../types/order'

const kitchenOrders = getKitchenOrders()
const counts = getKitchenCounts()
const statuses: KitchenStatus[] = ['pending', 'cooking', 'done']
const activeStatus = ref<KitchenStatus>('pending')

const statusLabels: Record<KitchenStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成'
}

const visibleOrders = computed(() => kitchenOrders[activeStatus.value])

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
</style>
