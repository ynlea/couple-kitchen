<template>
  <view
    class="admin-card journal-card"
    hover-class="admin-card--pressed"
    @tap="emit('open', order.id)"
  >
    <view class="washi-strip" />

    <view class="admin-card__header">
      <view class="admin-card__title-wrap">
        <text class="admin-card__meal">{{ mealLabel }}</text>
        <text class="admin-card__qty">共 {{ totalQuantity }} 份</text>
      </view>
      <view class="admin-card__status" :class="`admin-card__status--${status}`">
        <line-icon :name="statusIcon[status]" size="26rpx" />
        <text>{{ statusLabel[status] }}</text>
      </view>
    </view>

    <text class="admin-card__items">{{ itemSummary }}</text>

    <view v-if="order.note" class="admin-card__note">
      <line-icon name="note" size="26rpx" />
      <text>{{ order.note }}</text>
    </view>

    <view class="admin-card__meta">
      <view class="admin-card__time">
        <line-icon name="clock" size="24rpx" />
        <text>{{ submittedTimeLabel }} 下单</text>
      </view>
      <view class="admin-card__detail-link">
        <text>看详情</text>
        <line-icon name="arrow-right" size="22rpx" />
      </view>
    </view>

    <view class="order-actions" @tap.stop>
      <button
        v-if="status === 'pending'"
        class="btn-cook"
        hover-class="admin-btn--pressed"
        @tap.stop="emit('advance', order.id)"
      >
        接单开始制作
      </button>
      <button
        v-else-if="status === 'cooking'"
        class="btn-done"
        hover-class="admin-btn--pressed"
        @tap.stop="emit('advance', order.id)"
      >
        标记已做好
      </button>
      <button v-else class="btn-finish" disabled>
        已完成
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '../../constants/icons'
import type { KitchenStatus, RuntimeOrder } from '../../types/order'
import {
  formatOrderDateTime,
  getOrderMealLabel,
  getOrderTotalQuantity
} from '../../utils/order-view'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  order: RuntimeOrder
  status: KitchenStatus
}>()

const emit = defineEmits<{
  advance: [orderId: string]
  open: [orderId: string]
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

const mealLabel = computed(() => getOrderMealLabel(props.order))
const totalQuantity = computed(() => getOrderTotalQuantity(props.order))
const submittedTimeLabel = computed(() => formatOrderDateTime(props.order.submittedAt))
const itemSummary = computed(() => {
  return props.order.items.map(item => `${item.name} × ${item.quantity}`).join('、')
})
</script>

<style lang="scss">
.admin-card {
  position: relative;
  overflow: hidden;
  padding: 24rpx 24rpx 22rpx;
  margin-bottom: 18rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.admin-card--pressed {
  transform: scale(0.99);
  background: var(--paper-warm);
}

.admin-card__header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.admin-card__title-wrap {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.admin-card__meal {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.admin-card__qty {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 600;
}

.admin-card__status {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  padding: 5rpx 16rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 700;
}

.admin-card__status--pending {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.admin-card__status--cooking {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

.admin-card__status--done {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.admin-card__items {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 14rpx;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.55;
  color: var(--text);
}

.admin-card__note {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  gap: 8rpx;
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  line-height: 1.45;
}

.admin-card__meta {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.admin-card__time {
  display: flex;
  align-items: center;
  gap: 6rpx;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

.admin-card__detail-link {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.order-actions {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 14rpx;
  margin-top: 16rpx;
}

.order-actions button {
  display: flex;
  flex: 1;
  height: 74rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  font-size: 25rpx;
  font-weight: 700;
  font-family: var(--font-body);
  line-height: 1;
}

.order-actions button::after {
  border: 0;
}

.admin-btn--pressed {
  transform: scale(0.97);
  opacity: 0.92;
}

.btn-cook {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.btn-done {
  background: var(--accent);
  color: #fff;
  box-shadow: var(--card-shadow-sm);
}

.btn-finish {
  border: 1rpx solid var(--border-soft);
  background: var(--gray-bg);
  color: var(--text-tertiary);
}
</style>
