<template>
  <view class="admin-card">
    <view class="admin-card__header">
      <text>{{ order.id }}</text>
      <text class="admin-card__status" :class="`admin-card__status--${status}`">
        <line-icon :name="statusIcon[status]" size="26rpx" :stroke-width="2" />
        <text>{{ statusLabel[status] }}</text>
      </text>
    </view>

    <text class="admin-card__items">{{ itemSummary }}</text>
    <view v-if="order.note" class="admin-card__note">
      <line-icon name="note" size="28rpx" />
      <text>{{ order.note }}</text>
    </view>
    <view class="admin-card__time">
      <line-icon name="clock" size="28rpx" />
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
import type { RuntimeOrder, RuntimeOrderStatus } from '../../types/order'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  order: RuntimeOrder
  status: RuntimeOrderStatus
}>()

const emit = defineEmits<{
  advance: [orderId: string]
}>()

const statusLabel: Record<RuntimeOrderStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成'
}

const statusIcon: Record<RuntimeOrderStatus, IconName> = {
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
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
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

.admin-card__note,
.admin-card__time {
  display: flex;
  align-items: center;
  gap: 8rpx;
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
  border: 4rpx solid transparent;
  border-radius: 20rpx;
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
}

.btn-cook {
  background: var(--primary);
  border-color: var(--primary);
}

.btn-done {
  background: var(--green);
  border-color: var(--green);
}

.btn-finish {
  background: var(--gray);
  border-color: var(--gray);
}
</style>
