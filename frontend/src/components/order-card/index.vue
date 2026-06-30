<template>
  <view class="admin-card">
    <view class="admin-card__header">
      <text>{{ order.id }}</text>
      <text class="admin-card__status" :class="`admin-card__status--${status}`">
        {{ statusEmoji[status] }} {{ statusLabel[status] }}
      </text>
    </view>

    <text class="admin-card__items">{{ order.items.join('、') }}</text>
    <text v-if="order.note" class="admin-card__note">📝 {{ order.note }}</text>
    <text class="admin-card__time">下单时间: {{ order.time }}</text>

    <view class="order-actions">
      <button v-if="status === 'pending'" class="btn-accept">接单</button>
      <button v-if="status === 'pending'" class="btn-cook">开始制作</button>
      <button v-if="status === 'cooking'" class="btn-done">完成</button>
      <button v-if="status === 'done'" class="btn-finish" disabled>已完成</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { KitchenOrder, KitchenStatus } from '../../types/order'

defineProps<{
  order: KitchenOrder
  status: KitchenStatus
}>()

const statusLabel: Record<KitchenStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成'
}

const statusEmoji: Record<KitchenStatus, string> = {
  pending: '📋',
  cooking: '🍳',
  done: '✅'
}
</script>

<style lang="scss">
.admin-card {
  position: relative;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
  background: var(--card);
}

.admin-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.1);
  pointer-events: none;
}

.admin-card__header {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 12rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.admin-card__status {
  padding: 4rpx 20rpx;
  border-radius: 28rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: var(--text);
}

.admin-card__status--pending {
  background: var(--primary-bg);
}

.admin-card__status--cooking {
  background: var(--green-bg);
}

.admin-card__status--done {
  background: var(--gray-bg);
}

.admin-card__items,
.admin-card__note,
.admin-card__time {
  position: relative;
  z-index: 1;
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

.order-actions {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.order-actions button {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 20rpx;
  border: 4rpx solid transparent;
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
}

.btn-accept {
  background: var(--primary);
  border-color: var(--primary);
}

.btn-cook {
  background: var(--green);
  border-color: var(--green);
}

.btn-done,
.btn-finish {
  background: var(--gray);
  border-color: var(--gray);
}
</style>
