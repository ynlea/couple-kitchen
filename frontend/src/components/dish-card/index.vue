<template>
  <view class="dish-card journal-card" @tap="emit('open', dish.id)">
    <!-- 和纸胶带 -->
    <view class="washi-strip" />
    <!-- 角落花瓣 -->
    <view class="petal-corner" />

    <view class="dish-card__image-wrap">
      <image
        v-if="getImageSrc(dish)"
        class="dish-card__image"
        :src="getImageSrc(dish)"
        mode="aspectFill"
        :lazy-load="true"
        @error="markImageFailed(dish.imageUrl, dish.id)"
      />
      <view v-else class="dish-card__image-empty">
        <line-icon name="note" size="48rpx" />
      </view>
    </view>

    <view class="dish-card__content">
      <text class="dish-card__name">{{ dish.name }}</text>
      <text class="dish-card__desc">{{ dish.description }}</text>
    </view>

    <view class="dish-card__action">
      <view v-if="count > 0" class="stepper">
        <view class="stepper__button" @tap.stop="emit('decrease', dish.id)">
          <line-icon name="quantity-minus-deco" size="54rpx" />
        </view>
        <text class="stepper__count">{{ count }}</text>
      </view>
      <view class="dish-add" @tap.stop="handleAddTap">
        <line-icon name="quantity-add-deco" size="54rpx" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { Dish } from '../../types/dish'
import { useVariantImage } from '../../hooks/use-variant-image'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  dish: Dish
  count: number
}>()

const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

const emit = defineEmits<{
  open: [dishId: string]
  add: [dishId: string]
  increase: [dishId: string]
  decrease: [dishId: string]
}>()

function getImageSrc (dish: Dish) {
  return getVariantImageSrc(dish.imageUrl, dish.id)
}

function handleAddTap () {
  if (props.count > 0) {
    emit('increase', props.dish.id)
    return
  }

  emit('add', props.dish.id)
}
</script>

<style lang="scss">
.dish-card {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 18rpx;
  padding: 20rpx 116rpx 28rpx 18rpx;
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
  padding-bottom: 48rpx;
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
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.dish-card__action {
  position: absolute;
  right: 18rpx;
  bottom: 16rpx;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4rpx;
}

.dish-add {
  position: relative;
  display: flex;
  width: 54rpx;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  line-height: 1;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 2rpx;
}

.stepper__button {
  display: flex;
  width: 54rpx;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.stepper__count {
  width: 34rpx;
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 54rpx;
  text-align: center;
}
</style>
