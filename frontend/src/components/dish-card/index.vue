<template>
  <view class="dish-card journal-card" @tap="emit('open', dish.id)">
    <!-- 和纸胶带 -->
    <view class="washi-strip" />
    <!-- 角落花瓣 -->
    <view class="petal-corner" />

    <view class="dish-card__image-wrap">
      <image v-if="dish.imageUrl" class="dish-card__image" :src="dish.imageUrl" mode="aspectFill" />
      <view v-else class="dish-card__image-empty">
        <line-icon name="note" size="48rpx" />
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
        <button class="stepper__button" @tap.stop="emit('decrease', dish.id)">−</button>
        <text class="stepper__count">{{ count }}</text>
        <button class="stepper__button" @tap.stop="emit('increase', dish.id)">+</button>
      </view>
      <button v-else class="dish-add" @tap.stop="emit('add', dish.id)">
        <line-icon name="plus" size="52rpx" />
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
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 18rpx;
  padding: 20rpx 18rpx;
  margin-bottom: 24rpx;
}

.dish-card__image-wrap {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  width: 156rpx;
  height: 156rpx;
  overflow: hidden;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 28rpx 28rpx 8rpx;
  background: var(--paper-warm);
  box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.50);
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
  z-index: 2;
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
  padding: 3rpx 14rpx;
  border: 2rpx solid var(--border);
  border-radius: 4rpx 20rpx 20rpx 4rpx;
  background: rgba(237, 248, 240, 0.80);
  color: var(--text);
  font-size: 20rpx;
  transform: rotate(-0.3deg);
}

.dish-card__action {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  padding-right: 4rpx;
}

.dish-add {
  position: relative;
  display: flex;
  width: 76rpx;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  line-height: 1;
}

.dish-add::before {
  content: '';
  position: absolute;
  width: 66rpx;
  height: 66rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 50%;
  background: rgba(255, 240, 244, 0.40);
  box-shadow: none;
}

.dish-add .line-icon {
  position: relative;
  z-index: 1;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 4rpx;
  border: 2rpx solid rgba(241, 214, 221, 0.72);
  border-radius: 999rpx;
  background: rgba(254, 250, 247, 0.80);
}

.stepper__button {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-strong);
  border-radius: 50%;
  background: rgba(255, 240, 244, 0.60);
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 800;
  line-height: 1;
  box-shadow: none;
}

.stepper__count {
  width: 36rpx;
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 52rpx;
  text-align: center;
}
</style>
