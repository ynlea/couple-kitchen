<template>
  <view class="review-item" :class="{ 'review-item--photo': Boolean(review.photoUrl) }">
    <line-icon class="review-item__petal" name="sakura-petal" size="34rpx" />
    <image
      v-if="review.photoUrl && !hasImageFailed(review.photoUrl, photoKey)"
      class="review-item__photo"
      :src="photoSrc"
      mode="aspectFill"
      aria-label="预览评价照片"
      role="button"
      @tap.stop="emit('preview', review)"
      @error="markImageFailed(review.photoUrl, photoKey)"
    />
    <view v-else-if="review.photoUrl" class="review-item__photo review-item__photo--empty">
      <line-icon name="note" size="46rpx" />
    </view>

    <view class="review-item__body">
      <view class="review-item__meta">
        <view v-if="review.rating" class="review-item__rating">
          <line-icon :name="ratingIcon" size="30rpx" />
          <text>{{ ratingLabels[review.rating] }}</text>
        </view>
        <text class="review-item__date">{{ formattedDate }}</text>
      </view>
      <text v-if="review.note" class="review-item__note">{{ review.note }}</text>
      <text v-else class="review-item__note review-item__note--muted">这次只留下了照片或评价</text>
    </view>

    <view v-if="review.photoUrl" class="review-item__preview" aria-label="预览评价照片" role="button" @tap.stop="emit('preview', review)">
      <line-icon name="arrow-right" size="34rpx" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import { useVariantImage } from '../../hooks/use-variant-image'
import type { DishReview } from '../../types/dish-review'
import { getImageCacheKey } from '../../utils/image-url'

const props = defineProps<{
  review: DishReview
}>()

const emit = defineEmits<{
  preview: [review: DishReview]
}>()

const ratingLabels = DISH_REVIEW_RATING_LABELS
const { getSrc: getVariantImageSrc, hasFailed: hasImageFailed, markFailed: markImageFailed } = useVariantImage('thumbnail')
const photoKey = computed(() => getImageCacheKey('dish-review', props.review.id, props.review.photoUrl, props.review.updatedAt))
const photoSrc = computed(() => getVariantImageSrc(props.review.photoUrl, photoKey.value))
const formattedDate = computed(() => formatReviewDate(props.review.updatedAt))
const ratingIcon = computed<IconName>(() => {
  if (props.review.rating === 'like') return 'heart'
  if (props.review.rating === 'normal') return 'star'
  return 'edit'
})

function formatReviewDate (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}月${day}日 ${hour}:${minute}`
}
</script>

<style lang="scss">
.review-item {
  position: relative;
  display: flex;
  min-height: 128rpx;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
  overflow: hidden;
  padding: 22rpx 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 26rpx 22rpx 8rpx;
  background: rgba(254, 250, 247, 0.94);
  box-shadow: 3rpx 4rpx 0 rgba(224, 174, 187, 0.16);
}

.review-item:last-child {
  margin-bottom: 0;
}

.review-item__petal {
  position: absolute;
  top: 8rpx;
  right: 10rpx;
  opacity: 0.45;
  pointer-events: none;
  transform: rotate(18deg);
}

.review-item__photo {
  width: 116rpx;
  height: 116rpx;
  flex-shrink: 0;
  border: 3rpx solid rgba(255, 255, 255, 0.94);
  border-radius: 7rpx 24rpx 20rpx 7rpx;
  background: var(--paper-warm);
  box-shadow: 0 5rpx 12rpx rgba(96, 54, 70, 0.12);
  transform: rotate(-1deg);
}

.review-item__photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.review-item__body {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
}

.review-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  color: var(--text-muted);
  font-size: 22rpx;
}

.review-item__rating {
  display: inline-flex;
  align-items: center;
  gap: 5rpx;
  padding: 4rpx 12rpx;
  border: 2rpx dashed rgba(224, 174, 187, 0.62);
  border-radius: 6rpx 20rpx 20rpx 6rpx;
  background: rgba(255, 240, 244, 0.7);
  color: var(--primary-strong);
  font-weight: 700;
}

.review-item__note {
  display: block;
  margin-top: 10rpx;
  color: var(--text);
  font-size: 25rpx;
  line-height: 1.55;
  word-break: break-word;
}

.review-item__note--muted {
  color: var(--text-secondary);
}

.review-item__preview {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}
</style>
