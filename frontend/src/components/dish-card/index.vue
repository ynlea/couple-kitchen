<template>
  <view class="dish-card">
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

    <view v-if="count > 0" class="stepper">
      <button class="stepper__button" @tap="emit('decrease', dish.id)">−</button>
      <text class="stepper__count">{{ count }}</text>
      <button class="stepper__button" @tap="emit('increase', dish.id)">+</button>
    </view>
    <button v-else class="dish-add" @tap="emit('add', dish.id)">
      <text class="dish-add__plus">+</text>
    </button>
  </view>
</template>

<script setup lang="ts">
import type { Dish } from '../../types/dish'

defineProps<{
  dish: Dish
  count: number
}>()

const emit = defineEmits<{
  add: [dishId: string]
  increase: [dishId: string]
  decrease: [dishId: string]
}>()
</script>

<style lang="scss">
.dish-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 20rpx;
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

.dish-card__image-wrap {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 160rpx;
  height: 160rpx;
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
  font-size: 22rpx;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  font-size: 20rpx;
  color: var(--text);
}

.dish-add {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 68rpx;
  height: 68rpx;
  border: 4rpx solid #fff;
  border-radius: 16rpx;
  background: var(--primary);
  box-shadow: 0 4rpx 12rpx rgba(240, 150, 180, 0.3);
}

.dish-add__plus {
  color: #fff;
  font-size: 40rpx;
  line-height: 1;
}

.stepper {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-shrink: 0;
}

.stepper__button {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 32rpx;
}

.stepper__count {
  min-width: 24rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--primary);
  text-align: center;
}
</style>
