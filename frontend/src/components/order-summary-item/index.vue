<template>
  <view
    class="order-summary journal-card"
    hover-class="order-summary--pressed"
    role="button"
    :aria-label="accessibleLabel"
    @tap="emit('open', order.id)"
  >
    <view class="washi-strip" />

    <view class="order-summary__top">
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
          <line-icon name="hot-dish" size="60rpx" />
        </view>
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

        <view class="order-summary__facts-row">
          <view class="order-summary__facts">
            <text class="order-summary__qty">共 {{ totalQuantity }} 份</text>
            <text class="order-summary__separator">·</text>
            <text class="order-summary__amount">¥{{ formattedAmount }}</text>
          </view>
          <line-icon class="order-summary__arrow" name="arrow-right" size="24rpx" />
        </view>
      </view>
    </view>

    <!-- 底部直达快捷按钮 -->
    <view v-if="showQuickActions" class="order-summary__actions" @tap.stop>
      <button
        v-if="order.items.length > 0"
        class="order-summary__btn"
        hover-class="order-summary__btn--pressed"
        @tap.stop="emit('reorder', order)"
      >
        再来一单
      </button>
      <button
        v-if="order.status === 'done' && pendingReviewCount > 0"
        class="order-summary__btn order-summary__btn--primary"
        hover-class="order-summary__btn--pressed"
        @tap.stop="emit('review', order)"
      >
        去评价（{{ pendingReviewCount }}）
      </button>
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
  review: [order: RuntimeOrder]
  reorder: [order: RuntimeOrder]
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
const showQuickActions = computed(() =>
  props.order.items.length > 0 || (props.order.status === 'done' && props.pendingReviewCount > 0)
)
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
  width: 100%;
  overflow: hidden;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
  box-sizing: border-box;
  text-align: left;
  transition: background-color 140ms ease, transform 140ms ease;
}

.order-summary--pressed {
  background: var(--paper-warm);
  transform: scale(0.994);
}

.order-summary__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: stretch;
  gap: 20rpx;
}

.order-summary__media {
  position: relative;
  width: 152rpx;
  height: 152rpx;
  flex-shrink: 0;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper-warm);
}

.order-summary__image {
  width: 100%;
  height: 100%;
}

.order-summary__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
}

.order-summary__image-count {
  position: absolute;
  right: 8rpx;
  bottom: 8rpx;
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.2;
}

.order-summary__content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.order-summary__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.order-summary__meal {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.25;
}

.order-summary__status {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.2;
}

.order-summary__status--pending {
  background: var(--paper-warm);
  color: var(--primary-strong);
}

.order-summary__status--cooking {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

.order-summary__status--done {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.order-summary__status--cancelled {
  background: var(--gray-bg);
  color: var(--text-tertiary);
}

.order-summary__date {
  margin-top: 6rpx;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
  line-height: 1.3;
}

.order-summary__dishes {
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-summary__facts-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 10rpx;
}

.order-summary__facts {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.order-summary__qty {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.order-summary__separator {
  color: var(--border-strong);
  font-size: 20rpx;
}

.order-summary__amount {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
}

.order-summary__arrow {
  opacity: 0.55;
}

.order-summary__actions {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.order-summary__btn {
  display: flex;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.order-summary__btn::after {
  border: 0;
}

.order-summary__btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-weight: 700;
  box-shadow: var(--cta-shadow);
}

.order-summary__btn--pressed {
  transform: scale(0.96);
  opacity: 0.92;
}
</style>
