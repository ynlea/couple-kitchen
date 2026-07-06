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
  position: relative;
  overflow: hidden;
  padding: 26rpx 28rpx;
  margin-bottom: 22rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
}

.admin-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.admin-card::after {
  content: '';
  position: absolute;
  right: 16rpx;
  bottom: 10rpx;
  width: 92rpx;
  height: 74rpx;
  border: 3rpx solid rgba(223, 111, 145, 0.14);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  transform: rotate(-7deg);
  opacity: 0.32;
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
  border: 3rpx solid var(--border);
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
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  font-size: 24rpx;
  font-weight: 600;
  font-family: var(--font-body);
}

.btn-cook {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.btn-done {
  border-color: var(--green);
  background: var(--green);
  color: #fff;
  box-shadow: 4rpx 4rpx 0 rgba(91, 143, 115, 0.14);
}

.btn-finish {
  border-color: var(--gray);
  background: var(--gray-bg);
  color: var(--text-muted);
}
</style>
