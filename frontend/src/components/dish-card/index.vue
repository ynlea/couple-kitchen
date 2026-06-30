<template>
  <view class="dish-card" @tap="emit('open', dish.id)">
    <view class="dish-card__image-wrap">
      <image class="dish-card__image" :src="dish.imageUrl" mode="aspectFill" />
    </view>

    <view class="dish-card__content">
      <text class="dish-card__name">{{ dish.name }}</text>
      <text class="dish-card__desc">{{ dish.description }}</text>
      <view class="dish-card__tags">
        <text v-for="tag in dish.tags" :key="tag" class="dish-card__tag">{{ tag }}</text>
      </view>
    </view>

    <view class="dish-card__action">
      <view v-if="count > 0" class="stepper">
        <button class="stepper__button" @tap.stop="emit('decrease', dish.id)">-</button>
        <text class="stepper__count">{{ count }}</text>
        <button class="stepper__button" @tap.stop="emit('increase', dish.id)">+</button>
      </view>
      <button v-else class="dish-add" @tap.stop="emit('add', dish.id)">
        <line-icon name="plus" size="34rpx" :stroke-width="3" />
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { Dish } from '../../types/dish'
import LineIcon from '../line-icon/index.vue'

defineProps<{
  dish: Dish
  count: number
}>()

const emit = defineEmits<{
  open: [dishId: string]
  add: [dishId: string]
  increase: [dishId: string]
  decrease: [dishId: string]
}>()
</script>

<style lang="scss">
.dish-card {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 16rpx;
  padding: 18rpx;
  margin-bottom: 20rpx;
  background: var(--card);
}

.dish-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 44rpx 44rpx 12rpx;
  box-shadow: 6rpx 6rpx 0 rgba(240, 150, 180, 0.15);
  pointer-events: none;
}

.dish-card::after {
  content: '';
  position: absolute;
  top: 6rpx;
  right: -2rpx;
  bottom: -2rpx;
  left: 6rpx;
  z-index: -1;
  border: 2rpx solid rgba(255, 200, 210, 0.3);
  border-radius: 12rpx 44rpx 44rpx 12rpx;
  pointer-events: none;
}

.dish-card__image-wrap {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 144rpx;
  height: 144rpx;
  overflow: hidden;
  border: 3rpx solid var(--border);
  border-radius: 8rpx 28rpx 28rpx 8rpx;
  background: var(--gray-bg);
}

.dish-card__image {
  width: 100%;
  height: 100%;
}

.dish-card__content {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.dish-card__name {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--text);
}

.dish-card__desc {
  display: block;
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dish-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 12rpx;
}

.dish-card__tag {
  padding: 4rpx 14rpx;
  border: 3rpx solid var(--border);
  border-radius: 6rpx 24rpx 24rpx 6rpx;
  background: var(--green-bg);
  color: var(--text);
  font-size: 20rpx;
}

.dish-card__action {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 0 0 150rpx;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
}

.dish-add {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  border: 4rpx solid #fff;
  border-radius: 16rpx;
  background: var(--primary);
  box-shadow: 0 4rpx 12rpx rgba(240, 150, 180, 0.3);
  color: #fff;
  line-height: 1;
}

.stepper {
  display: flex;
  width: 150rpx;
  align-items: center;
  justify-content: flex-end;
  gap: 6rpx;
}

.stepper__button {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border: 4rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 30rpx;
  line-height: 1;
}

.stepper__count {
  width: 34rpx;
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 600;
  line-height: 52rpx;
  text-align: center;
}
</style>
