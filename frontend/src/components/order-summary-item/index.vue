<template>
  <view
    class="order-summary"
    hover-class="order-summary--pressed"
    role="button"
    :aria-label="accessibleLabel"
    @tap="emit('open', order.id)"
  >
    <line-icon class="order-summary__flower" name="dish-flower" size="74rpx" />

    <view class="order-summary__media">
      <image
        v-if="coverItem && shouldShowImage(coverItem)"
        class="order-summary__image"
        :src="getImageSrc(coverItem)"
        mode="aspectFill"
        :lazy-load="true"
        @error="markImageFailed(coverItem?.imageUrl, getImageKey(coverItem))"
      />
      <view v-else class="order-summary__image order-summary__image--empty">
        <line-icon name="hot-dish" size="72rpx" />
      </view>
      <line-icon class="order-summary__media-petal" name="sakura-petal" size="34rpx" />
      <text v-if="overflowImageCount > 0" class="order-summary__image-count">
        +{{ overflowImageCount }}
      </text>
    </view>

    <view class="order-summary__content">
      <view class="order-summary__header">
        <text class="order-summary__meal">{{ mealLabel }}</text>
        <text
          class="order-summary__status"
          :class="`order-summary__status--${order.status}`"
        >
          {{ statusLabel }}
        </text>
      </view>
      <text class="order-summary__date">{{ formattedDate }}</text>
      <text class="order-summary__dishes">{{ dishSummary }}</text>

      <view class="order-summary__footer">
        <view class="order-summary__facts">
          <text>{{ totalQuantity }} 份</text>
          <text class="order-summary__separator">·</text>
          <text class="order-summary__amount">¥{{ formattedAmount }}</text>
        </view>
        <view v-if="pendingReviewCount > 0" class="order-summary__pending">
          <text>待评价 {{ pendingReviewCount }} 道</text>
          <line-icon name="arrow-right" size="26rpx" />
        </view>
        <line-icon v-else class="order-summary__arrow" name="arrow-right" size="28rpx" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ORDER_STATUS_LABELS } from '../../constants/orders'
import { useVariantImage } from '../../hooks/use-variant-image'
import type { RuntimeOrder, RuntimeOrderItem } from '../../types/order'
import { getImageCacheKey } from '../../utils/image-url'
import {
  formatOrderDateTime,
  getOrderMealLabel,
  getOrderSummaryNames,
  getOrderTotalQuantity
} from '../../utils/order-view'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  order: RuntimeOrder
  pendingReviewCount: number
}>()

const emit = defineEmits<{
  open: [orderId: string]
}>()

const { getSrc: getVariantImageSrc, hasFailed: hasImageFailed, markFailed: markImageFailed } = useVariantImage('thumbnail')
const imageItems = computed(() => props.order.items.filter(item => Boolean(item.imageUrl)))
const coverItem = computed(() => imageItems.value[0] ?? null)
const overflowImageCount = computed(() => Math.max(imageItems.value.length - 1, 0))
const formattedDate = computed(() => formatOrderDateTime(props.order.createdAt))
const mealLabel = computed(() => getOrderMealLabel(props.order))
const statusLabel = computed(() => ORDER_STATUS_LABELS[props.order.status])
const dishSummary = computed(() => getOrderSummaryNames(props.order) || '暂无菜品信息')
const totalQuantity = computed(() => getOrderTotalQuantity(props.order))
const formattedAmount = computed(() => formatAmount(props.order.totalPrice))
const accessibleLabel = computed(() => {
  const reviewText = props.pendingReviewCount > 0
    ? `，待评价 ${props.pendingReviewCount} 道`
    : ''
  return `${formattedDate.value}，${mealLabel.value}，${statusLabel.value}，共 ${totalQuantity.value} 份，金额 ${formattedAmount.value} 元${reviewText}`
})

function getImageKey (item: RuntimeOrderItem) {
  return getImageCacheKey('order-summary', props.order.id, item.id, item.imageUrl)
}

function getImageSrc (item: RuntimeOrderItem) {
  return getVariantImageSrc(item.imageUrl ?? '', getImageKey(item))
}

function shouldShowImage (item: RuntimeOrderItem) {
  return Boolean(item.imageUrl) && !hasImageFailed(item.imageUrl, getImageKey(item))
}

function formatAmount (value: number) {
  if (!Number.isFinite(value)) return '0'
  return value.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}
</script>

<style lang="scss">
.order-summary {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 190rpx;
  align-items: stretch;
  gap: 20rpx;
  overflow: hidden;
  padding: 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 24rpx 10rpx;
  background: rgba(255, 252, 249, 0.97);
  box-shadow: 3rpx 4rpx 0 rgba(224, 174, 187, 0.18);
  text-align: left;
  transition: background-color 120ms ease, transform 120ms ease;
}

.order-summary--pressed {
  background: var(--paper-warm);
  transform: scale(0.992);
}

.order-summary__content {
  position: relative;
  z-index: 2;
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.order-summary__header,
.order-summary__footer,
.order-summary__facts,
.order-summary__pending {
  display: flex;
  align-items: center;
}

.order-summary__header,
.order-summary__footer {
  justify-content: space-between;
  gap: 18rpx;
}

.order-summary__flower {
  position: absolute;
  top: -16rpx;
  right: -12rpx;
  z-index: 1;
  opacity: 0.12;
  pointer-events: none;
  transform: rotate(10deg);
}

.order-summary__media {
  position: relative;
  z-index: 2;
  width: 150rpx;
  height: 150rpx;
  flex-shrink: 0;
  align-self: center;
  overflow: hidden;
  border: 3rpx solid rgba(255, 255, 255, 0.92);
  border-radius: 8rpx 22rpx 22rpx 8rpx;
  background: var(--paper-warm);
  box-shadow: 0 5rpx 12rpx rgba(96, 54, 70, 0.12);
  transform: rotate(-0.8deg);
}

.order-summary__image {
  display: block;
  width: 100%;
  height: 100%;
}

.order-summary__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.order-summary__media-petal {
  position: absolute;
  top: 6rpx;
  left: 6rpx;
  opacity: 0.78;
  pointer-events: none;
  transform: rotate(-18deg);
}

.order-summary__image-count {
  position: absolute;
  right: 8rpx;
  bottom: 8rpx;
  min-width: 42rpx;
  padding: 4rpx 8rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.8);
  border-radius: 999rpx;
  background: rgba(91, 58, 70, 0.72);
  color: #fff;
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
}

.order-summary__date {
  display: block;
  margin-top: 4rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-summary__meal {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-summary__status {
  flex-shrink: 0;
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}

.order-summary__status--pending,
.order-summary__status--cooking {
  color: var(--primary-strong);
}

.order-summary__status--done {
  color: var(--accent-strong);
}

.order-summary__status--cancelled {
  color: var(--text-muted);
}

.order-summary__dishes {
  display: -webkit-box;
  min-height: 58rpx;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 650;
  line-height: 1.38;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.order-summary__footer {
  min-height: 36rpx;
  margin-top: auto;
  padding-top: 8rpx;
  border-top: 2rpx dashed rgba(224, 174, 187, 0.55);
}

.order-summary__facts {
  min-width: 0;
  gap: 8rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.order-summary__separator {
  color: var(--text-muted);
}

.order-summary__amount {
  color: var(--text);
  font-weight: 700;
}

.order-summary__pending {
  flex-shrink: 0;
  gap: 1rpx;
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
}

.order-summary__arrow {
  flex-shrink: 0;
  color: var(--text-muted);
}
</style>
