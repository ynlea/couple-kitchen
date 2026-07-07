<template>
  <view class="admin-card journal-card">
    <view class="washi-strip" />

    <view class="admin-card__header">
      <text>{{ order.id }}</text>
      <text class="admin-card__status" :class="`admin-card__status--${status}`">
        <line-icon :name="statusIcon[status]" size="30rpx" />
        <text>{{ statusLabel[status] }}</text>
      </text>
    </view>

    <text class="admin-card__items">{{ itemSummary }}</text>
    <view v-if="order.note" class="admin-card__note">
      <line-icon name="note" size="30rpx" />
      <text>{{ order.note }}</text>
    </view>
    <view class="admin-card__time">
      <line-icon name="clock" size="30rpx" />
      <text>下单时间: {{ order.submittedAt }}</text>
    </view>

    <view class="order-actions">
      <button v-if="status === 'pending'" class="btn-cook" @tap="emit('advance', order.id)">
        开始制作
      </button>
      <button v-if="status === 'cooking'" class="btn-done" @tap="emit('advance', order.id)">
        完成
      </button>
      <button v-if="status === 'done'" class="btn-finish" disabled>
        已完成
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '../../constants/icons'
import type { KitchenStatus, RuntimeOrder } from '../../types/order'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  order: RuntimeOrder
  status: KitchenStatus
}>()

const emit = defineEmits<{
  advance: [orderId: string]
}>()

const statusLabel: Record<KitchenStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成'
}

const statusIcon: Record<KitchenStatus, IconName> = {
  pending: 'note',
  cooking: 'kitchen',
  done: 'check'
}

const itemSummary = computed(() => {
  return props.order.items.map(item => `${item.name} x ${item.quantity}`).join('、')
})
</script>

<style lang="scss">
.admin-card {
  overflow: hidden;
  padding: 28rpx 28rpx;
  margin-bottom: 24rpx;
}

.admin-card__header {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 12rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.admin-card__status {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 999rpx;
  background: rgba(255, 253, 249, 0.74);
  font-size: 22rpx;
  font-weight: 600;
  color: var(--text);
}

.admin-card__status--pending {
  border-color: var(--border-strong);
  color: var(--primary);
}

.admin-card__status--cooking {
  border-color: rgba(139, 183, 160, 0.72);
  color: var(--accent-strong);
}

.admin-card__status--done {
  color: var(--text-muted);
}

.admin-card__items,
.admin-card__note,
.admin-card__time {
  position: relative;
  z-index: 2;
  display: block;
}

.admin-card__items {
  font-size: 28rpx;
  line-height: 1.6;
  color: var(--text);
}

.admin-card__note,
.admin-card__time {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.admin-card__note,
.admin-card__time {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.order-actions {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.order-actions button {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 14rpx 24rpx 24rpx 14rpx;
  font-size: 24rpx;
  font-weight: 600;
  font-family: var(--font-body);
}

.btn-cook {
  border: 2rpx solid var(--primary);
  background: var(--primary);
  color: #fff;
  box-shadow: 3rpx 3rpx 0 var(--sakura-shadow);
}

.btn-done {
  border: 2rpx solid var(--green);
  background: var(--green);
  color: #fff;
  box-shadow: 3rpx 3rpx 0 rgba(91, 143, 115, 0.12);
}

.btn-finish {
  border: 2rpx solid var(--gray);
  background: var(--gray-bg);
  color: var(--text-muted);
}
</style>
