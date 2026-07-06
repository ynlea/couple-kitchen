<template>
  <view class="dish-card" @tap="emit('open', dish.id)">
    <view class="dish-card__image-wrap">
      <image v-if="dish.imageUrl" class="dish-card__image" :src="dish.imageUrl" mode="aspectFill" />
      <view v-else class="dish-card__image-empty">
        <line-icon name="note" size="42rpx" />
      </view>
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
  gap: 18rpx;
  padding: 18rpx 16rpx;
  margin-bottom: 22rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.48), transparent 56%),
    var(--card);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
}

.dish-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
  box-shadow: 6rpx 6rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.dish-card::after {
  content: '';
  position: absolute;
  right: 10rpx;
  bottom: 8rpx;
  width: 56rpx;
  height: 48rpx;
  border-radius: 54% 46% 58% 42%;
  background:
    radial-gradient(circle at 36% 50%, rgba(247, 168, 189, 0.48) 0 9rpx, transparent 10rpx),
    radial-gradient(circle at 62% 34%, rgba(255, 226, 232, 0.78) 0 10rpx, transparent 11rpx);
  opacity: 0.72;
  pointer-events: none;
}

.dish-card__image-wrap {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 144rpx;
  height: 144rpx;
  overflow: hidden;
  border: 4rpx solid rgba(241, 214, 221, 0.92);
  border-radius: 10rpx 30rpx 30rpx 10rpx;
  background: var(--gray-bg);
  box-shadow: inset 0 0 0 3rpx rgba(255, 255, 255, 0.48);
}

.dish-card__image {
  width: 100%;
  height: 100%;
}

.dish-card__image-empty {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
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
  position: relative;
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  overflow: visible;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
  color: #fff;
  line-height: 1;
}

.dish-add::before {
  content: '';
  position: absolute;
  width: 60rpx;
  height: 60rpx;
  border: 4rpx solid var(--border-strong);
  border-radius: 50%;
  background: var(--primary-bg);
  box-shadow: 3rpx 3rpx 0 var(--sakura-shadow);
}

.dish-add .line-icon {
  position: relative;
  z-index: 1;
}

.stepper {
  display: flex;
  width: 150rpx;
  align-items: center;
  justify-content: flex-end;
  gap: 8rpx;
  padding: 4rpx;
  border: 3rpx solid rgba(241, 214, 221, 0.82);
  border-radius: 999rpx;
  background: rgba(255, 250, 250, 0.8);
}

.stepper__button {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  border: 3rpx solid var(--border-strong);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 800;
  line-height: 1;
  box-shadow: 2rpx 2rpx 0 rgba(223, 111, 145, 0.12);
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
