<template>
  <view
    class="dish-card journal-card"
    :class="{ 'dish-card--selected': count > 0 }"
    hover-class="dish-card--pressed"
    @tap="emit('open', dish.id)"
  >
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
        <line-icon name="hot-dish" size="54rpx" />
      </view>
    </view>

    <view class="dish-card__content">
      <text class="dish-card__name">{{ dish.name }}</text>
      <view v-if="visibleTags.length > 0 || recipeTimeLabel" class="dish-card__tags">
        <view v-if="recipeTimeLabel" class="dish-card__time">
          <line-icon name="clock" size="20rpx" />
          <text>{{ recipeTimeLabel }}</text>
        </view>
        <text v-for="tag in visibleTags" :key="tag" class="dish-card__tag">{{ tag }}</text>
      </view>
      <text class="dish-card__desc" :class="{ 'dish-card__desc--compact': visibleTags.length > 0 || Boolean(recipeTimeLabel) }">
        {{ dish.description }}
      </text>
    </view>

    <view class="dish-card__action">
      <view v-if="count > 0" class="stepper">
        <view class="stepper__button" hover-class="stepper__button--pressed" @tap.stop="handleDecreaseTap">
          <line-icon name="quantity-minus-deco" size="46rpx" />
        </view>
        <text class="stepper__count">{{ count }}</text>
      </view>
      <view class="dish-add" hover-class="stepper__button--pressed" @tap.stop="handleAddTap">
        <line-icon name="quantity-add-deco" size="46rpx" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Dish } from '../../types/dish'
import { useVariantImage } from '../../hooks/use-variant-image'
import { triggerLightHaptic } from '../../utils/haptics'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  dish: Dish
  count: number
}>()

const visibleTags = computed(() => (props.dish.tags ?? []).filter(Boolean).slice(0, 2))
const recipeTimeLabel = computed(() => {
  if (!props.dish.hasRecipe || !props.dish.totalMinutes || props.dish.totalMinutes <= 0) return ''
  return `${props.dish.totalMinutes}分钟`
})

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
  triggerLightHaptic()
  if (props.count > 0) {
    emit('increase', props.dish.id)
    return
  }

  emit('add', props.dish.id)
}

function handleDecreaseTap () {
  triggerLightHaptic()
  emit('decrease', props.dish.id)
}
</script>

<style lang="scss">
.dish-card {
  position: relative;
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: stretch;
  gap: 20rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
  transition: background-color 140ms ease, transform 140ms ease;
}

.dish-card--selected {
  border-color: var(--border-strong);
  background: linear-gradient(135deg, var(--card) 58%, var(--primary-bg) 100%);
}

.dish-card--pressed {
  background: var(--paper-warm);
  transform: scale(0.994);
}

.dish-card__image-wrap {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  width: 156rpx;
  height: 156rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper-warm);
}

.dish-card__image {
  display: block;
  width: 100%;
  height: 100%;
  animation: img-fade-in 240ms ease-out;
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
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  padding: 2rpx 0 56rpx;
}

.dish-card__name {
  display: block;
  overflow: hidden;
  font-size: 29rpx;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dish-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 8rpx;
}

.dish-card__time {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}

.dish-card__tag {
  max-width: 148rpx;
  overflow: hidden;
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 500;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dish-card__desc {
  display: -webkit-box;
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.dish-card__desc--compact {
  margin-top: 6rpx;
  -webkit-line-clamp: 1;
}

.dish-card__action {
  position: absolute;
  right: 18rpx;
  bottom: 18rpx;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6rpx;
}

.dish-add {
  position: relative;
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
  line-height: 1;
  transition: transform 120ms ease;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.stepper__button {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  line-height: 1;
  transition: transform 120ms ease;
}

.stepper__button--pressed {
  transform: scale(0.88);
}

.stepper__count {
  min-width: 34rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 27rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 52rpx;
  text-align: center;
}
</style>
