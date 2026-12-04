<template>
  <view class="review-item" :class="{ 'review-item--photo': Boolean(review.photoUrl) }">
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
          <line-icon :name="ratingIcon" size="28rpx" />
          <text>{{ ratingLabels[review.rating] }}</text>
        </view>
        <text class="review-item__date">{{ formattedDate }}</text>
      </view>
      <text v-if="review.note" class="review-item__note">{{ review.note }}</text>
      <text v-else class="review-item__note review-item__note--muted">这次只留下了照片或评价</text>
    </view>

    <view v-if="review.photoUrl" class="review-item__preview" aria-label="预览评价照片" role="button" @tap.stop="emit('preview', review)">
      <line-icon name="arrow-right" size="28rpx" />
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
  min-height: 124rpx;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
  overflow: hidden;
  padding: 22rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow);
}

.review-item:last-child {
  margin-bottom: 0;
}

.review-item__photo {
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  border-radius: 16rpx;
  background: var(--paper-warm);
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
  font-size: 21rpx;
}

.review-item__date {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
}

.review-item__rating {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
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
  width: 56rpx;
  height: 56rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}
</style>
