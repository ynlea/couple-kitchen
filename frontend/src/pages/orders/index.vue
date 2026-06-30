<template>
  <page-shell current-tab="orders">
    <view class="page-header">
      <text class="page-header__title">我的订单</text>
      <text class="page-header__badge">全部订单 · 12</text>
    </view>

    <view class="active-order">
      <view class="active-order__head">
        <text class="active-order__id">订单 <text class="active-order__id-value">{{ active.id }}</text></text>
        <text class="active-order__status">制作中</text>
      </view>

      <view class="progress-track">
        <view class="progress-step">
          <view class="progress-step__dot progress-step__dot--done">✓</view>
          <text class="progress-step__label progress-step__label--done">已提交</text>
        </view>
        <view class="progress-line progress-line--done" />
        <view class="progress-step">
          <view class="progress-step__dot progress-step__dot--active">✚</view>
          <text class="progress-step__label progress-step__label--active">制作中</text>
        </view>
        <view class="progress-line" />
        <view class="progress-step">
          <view class="progress-step__dot">✓</view>
          <text class="progress-step__label">完成</text>
        </view>
      </view>

      <view class="active-order__body">
        <view v-for="item in active.items" :key="item.id" class="dish-row">
          <text>{{ item.name }}</text>
          <text class="dish-row__qty">× {{ item.quantity }}</text>
        </view>
        <view class="dish-row dish-row--summary">
          <text>共 {{ totalDishCount }} 道菜</text>
          <text>¥{{ active.totalPrice }}</text>
        </view>
        <view v-if="active.note" class="order-note">
          <line-icon name="note" size="28rpx" />
          <text>备注：{{ active.note }}</text>
        </view>
      </view>

      <view class="active-order__footer">
        <view class="active-order__time">
          <line-icon name="clock" size="28rpx" />
          <text>{{ active.submittedAt }} 提交</text>
        </view>
        <text class="active-order__remind">催一下 →</text>
      </view>
    </view>

    <section-card title="历史订单" extra="共 12 单" />

    <view
      v-for="order in history"
      :key="order.id"
      class="history-card"
    >
      <view class="history-card__date">
        <text class="history-card__day">{{ order.day }}</text>
        <text class="history-card__month">{{ order.month }}</text>
      </view>
      <view class="history-card__info">
        <text class="history-card__summary">{{ order.summary }}</text>
        <text class="history-card__meta">{{ order.meta }}</text>
      </view>
      <text class="history-card__status" :class="`history-card__status--${order.status}`">
        {{ order.status === 'done' ? '✓ 已完成' : '✕ 已取消' }}
      </text>
    </view>

    <view class="history-more">
      <text>查看更多历史订单 →</text>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import SectionCard from '../../components/section-card/index.vue'
import { getActiveOrder, getHistoryOrders } from '../../services/orders'

const active = getActiveOrder()
const history = getHistoryOrders()

const totalDishCount = computed(() => {
  return active.items.reduce((sum, item) => sum + item.quantity, 0)
})
</script>

<style lang="scss">
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8rpx 32rpx 24rpx;
}

.page-header__title {
  font-size: 40rpx;
  font-weight: 700;
  color: var(--text);
}

.page-header__badge {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  font-size: 22rpx;
  color: var(--text-secondary);
}

.active-order {
  position: relative;
  margin: 0 32rpx 36rpx;
  background: var(--card);
}

.active-order::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 40rpx 40rpx 12rpx;
  box-shadow: 6rpx 6rpx 0 rgba(240, 150, 180, 0.12);
  pointer-events: none;
}

.active-order__head,
.progress-track,
.active-order__body,
.active-order__footer {
  position: relative;
  z-index: 1;
}

.active-order__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 32rpx 16rpx;
}

.active-order__id {
  font-size: 24rpx;
  color: var(--text-secondary);
}

.active-order__id-value {
  color: var(--text);
  font-weight: 500;
}

.active-order__status {
  padding: 6rpx 20rpx;
  border: 3rpx solid var(--primary);
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.progress-track {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 24rpx 20rpx 16rpx;
}

.progress-step {
  display: flex;
  width: 112rpx;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.progress-step__dot {
  width: 56rpx;
  height: 56rpx;
  border: 5rpx solid var(--border);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--gray);
  color: #fff;
  box-shadow: 0 0 0 4rpx var(--card), 0 4rpx 12rpx rgba(240, 150, 180, 0.1);
  font-size: 24rpx;
  font-weight: 700;
}

.progress-step__dot--done {
  background: var(--green);
  border-color: var(--green);
}

.progress-step__dot--active {
  background: var(--primary);
  border-color: var(--primary);
  box-shadow: 0 0 0 8rpx var(--primary-bg), 0 4rpx 12rpx rgba(240, 150, 180, 0.15);
}

.progress-step__label {
  font-size: 20rpx;
  color: var(--text-muted);
}

.progress-step__label--done {
  color: var(--green);
  font-weight: 600;
}

.progress-step__label--active {
  color: var(--primary);
  font-weight: 600;
}

.progress-line {
  width: 64rpx;
  height: 0;
  margin-top: 24rpx;
  border-top: 5rpx dashed var(--border);
}

.progress-line--done {
  border-top-color: var(--primary);
}

.active-order__body {
  padding: 12rpx 32rpx 24rpx;
}

.dish-row {
  display: flex;
  justify-content: space-between;
  padding: 6rpx 0;
  font-size: 26rpx;
  color: var(--text);
}

.dish-row__qty {
  color: var(--text-secondary);
}

.dish-row--summary {
  margin-top: 8rpx;
  font-weight: 600;
  color: var(--primary);
}

.order-note {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 12rpx;
  padding: 16rpx 20rpx;
  border: 3rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--gray-bg);
  font-size: 22rpx;
  color: var(--text-secondary);
}

.active-order__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 32rpx 28rpx;
  border-top: 2rpx solid var(--border);
  font-size: 22rpx;
  color: var(--text-muted);
}

.active-order__time {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.active-order__remind {
  color: var(--primary);
  font-weight: 500;
}

.history-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin: 0 32rpx 20rpx;
  padding: 24rpx 28rpx;
  background: var(--card);
}

.history-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 12rpx 36rpx 36rpx 12rpx;
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.08);
  pointer-events: none;
}

.history-card__date {
  position: relative;
  z-index: 1;
  width: 96rpx;
  text-align: center;
  flex-shrink: 0;
}

.history-card__day,
.history-card__month,
.history-card__summary,
.history-card__meta {
  display: block;
}

.history-card__day {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--text);
  line-height: 1.2;
}

.history-card__month {
  font-size: 20rpx;
  color: var(--text-secondary);
}

.history-card__info {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.history-card__summary {
  font-size: 26rpx;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-card__meta {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.history-card__status {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
  font-weight: 600;
}

.history-card__status--done {
  background: var(--green-bg);
  color: var(--text);
}

.history-card__status--cancelled {
  background: var(--gray-bg);
  color: var(--text-muted);
}

.history-more {
  padding: 8rpx 0 32rpx;
  text-align: center;
  font-size: 22rpx;
  color: var(--text-secondary);
}
</style>
