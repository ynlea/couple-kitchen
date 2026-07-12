<template>
  <view class="review-item" :class="{ 'review-item--photo': Boolean(review.photoUrl) }">
    <image
      v-if="review.photoUrl && !hasImageFailed(photoKey)"
      class="review-item__photo"
      :src="photoSrc"
      mode="aspectFill"
      aria-label="预览评价照片"
      role="button"
      @tap.stop="emit('preview', review)"
      @error="markImageFailed(photoKey)"
    />
    <view v-else-if="review.photoUrl" class="review-item__photo review-item__photo--empty">
      <line-icon name="note" size="46rpx" />
    </view>

    <view class="review-item__body">
      <view class="review-item__meta">
        <text v-if="review.rating" class="review-item__rating">{{ ratingLabels[review.rating] }}</text>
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
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import type { DishReview } from '../../types/dish-review'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'

const props = defineProps<{
  review: DishReview
}>()

const emit = defineEmits<{
  preview: [review: DishReview]
}>()

const ratingLabels = DISH_REVIEW_RATING_LABELS
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const photoKey = computed(() => getImageCacheKey('dish-review', props.review.id, props.review.photoUrl, props.review.updatedAt))
const photoSrc = computed(() => getDisplayImageUrl(props.review.photoUrl, props.review.updatedAt || props.review.id))
const formattedDate = computed(() => formatReviewDate(props.review.updatedAt))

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
  display: flex;
  min-height: 128rpx;
  align-items: center;
  gap: 18rpx;
  padding: 20rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.review-item:last-child {
  border-bottom: 0;
}

.review-item__photo {
  width: 116rpx;
  height: 116rpx;
  flex-shrink: 0;
  border: 2rpx solid var(--border);
  border-radius: 8rpx;
  background: var(--paper-warm);
}

.review-item__photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.review-item__body {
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
  padding: 4rpx 14rpx;
  border-radius: 6rpx 20rpx 20rpx 6rpx;
  background: var(--primary-bg);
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
