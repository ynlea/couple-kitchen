<template>
  <page-shell current-tab="discover">
    <view v-if="isInitialLoading" class="discover-state">
      <line-icon class="discover-state__icon" name="compass" size="72rpx" />
      <text class="discover-state__title">家庭动态加载中</text>
      <text class="discover-state__desc">正在整理最近的订单和菜品记录</text>
    </view>

    <view v-else-if="isInitialError" class="discover-state">
      <line-icon class="discover-state__icon" name="info" size="72rpx" />
      <text class="discover-state__title">家庭动态加载失败</text>
      <text class="discover-state__desc">{{ householdSpaceStore.activityError }}</text>
      <button class="discover-state__action" @tap="loadActivity">重新加载</button>
    </view>

    <view v-else-if="activity" class="discover-page">
      <view class="activity-hero">
        <view class="activity-hero__title-row">
          <view>
            <text class="activity-hero__eyebrow">家庭动态</text>
            <text class="activity-hero__title">{{ recapTitle }}</text>
          </view>
          <line-icon name="heart" size="54rpx" />
        </view>
        <text class="activity-hero__subtitle">{{ recapSubtitle }}</text>
        <view class="activity-stats">
          <view v-for="stat in statCards" :key="stat.label" class="activity-stat">
            <text class="activity-stat__value">{{ stat.value }}</text>
            <text class="activity-stat__label">{{ stat.label }}</text>
          </view>
        </view>
      </view>

      <text class="section-title">最近订单</text>
      <view v-if="recentOrders.length > 0" class="activity-list">
        <view v-for="order in recentOrders" :key="order.id" class="order-activity">
          <image
            v-if="shouldShowActivityOrderImage(order)"
            :key="getActivityOrderImageKey(order)"
            class="order-activity__image"
            :src="getActivityOrderImageSrc(order)"
            mode="aspectFill"
            @error="markImageFailed(getActivityOrderImageKey(order))"
          />
          <view v-else class="order-activity__image order-activity__image--empty">
            <line-icon name="file" size="42rpx" />
          </view>
          <view class="order-activity__body">
            <view class="order-activity__head">
              <text class="order-activity__title">{{ order.previewDishName || order.mealLabel }}</text>
              <text class="order-activity__status" :class="`order-activity__status--${order.status}`">
                {{ statusLabels[order.status] }}
              </text>
            </view>
            <text class="order-activity__meta">
              {{ formatActivityDate(order.createdAt) }} · {{ order.itemCount }} 道菜 · 约 ¥{{ order.totalPrice }}
            </text>
            <text class="order-activity__meal">{{ order.mealLabel }} · {{ order.submittedAt }} 提交</text>
          </view>
        </view>
      </view>
      <view v-else class="activity-empty">
        <line-icon name="file" size="60rpx" />
        <text>还没有订单记录</text>
      </view>

      <text class="section-title">最近菜品记录</text>
      <view v-if="recentReviews.length > 0" class="review-grid">
        <view
          v-for="review in recentReviews"
          :key="review.id"
          class="review-activity"
          :class="{ 'review-activity--photo': Boolean(review.photoUrl) }"
          @tap="previewReviewPhoto(review)"
        >
          <image
            v-if="shouldShowReviewImage(review)"
            :key="getReviewImageKey(review)"
            class="review-activity__image"
            :src="getReviewImageSrc(review)"
            mode="aspectFill"
            @error="markImageFailed(getReviewImageKey(review))"
          />
          <view v-else class="review-activity__image review-activity__image--empty">
            <line-icon name="note" size="42rpx" />
          </view>
          <view class="review-activity__body">
            <view class="review-activity__head">
              <text class="review-activity__name">{{ review.dishName }}</text>
              <text v-if="review.rating" class="review-activity__rating">{{ ratingLabels[review.rating] }}</text>
            </view>
            <text v-if="review.note" class="review-activity__note">{{ review.note }}</text>
            <text v-else class="review-activity__note review-activity__note--muted">这次只留下了照片或评分</text>
            <text class="review-activity__date">{{ formatActivityDate(review.updatedAt) }}</text>
          </view>
          <line-icon v-if="review.photoUrl" class="review-activity__arrow" name="arrow-right" size="28rpx" />
        </view>
      </view>
      <view v-else class="activity-empty">
        <line-icon name="note" size="60rpx" />
        <text>还没有菜品记录</text>
      </view>

      <view class="discover-spacer" />
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import type { HouseholdActivityReview } from '../../services/profile'
import type { HouseholdActivityOrder } from '../../services/profile'
import type { RuntimeOrderStatus } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'

const householdSpaceStore = useHouseholdSpaceStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const ratingLabels = DISH_REVIEW_RATING_LABELS
const statusLabels: Record<RuntimeOrderStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成',
  cancelled: '已取消'
}

const activity = computed(() => householdSpaceStore.activity)
const recentOrders = computed(() => activity.value?.recentOrders ?? [])
const recentReviews = computed(() => activity.value?.recentReviews ?? [])
const isInitialLoading = computed(() => householdSpaceStore.isActivityLoading && !activity.value)
const isInitialError = computed(() => Boolean(householdSpaceStore.activityError) && !activity.value)
const recapTitle = computed(() => {
  const completedOrders = activity.value?.stats.completedOrders ?? 0
  return completedOrders > 0 ? `已经完成 ${completedOrders} 顿饭` : '从第一顿饭开始记录'
})
const recapSubtitle = computed(() => {
  const photoReviews = activity.value?.stats.photoReviews ?? 0
  if (photoReviews > 0) {
    return `已经留下 ${photoReviews} 张菜品照片，之后点菜会越来越有记忆点`
  }
  return '提交订单和记录菜品后，这里会沉淀你们的真实动态'
})
const statCards = computed(() => {
  const stats = activity.value?.stats
  return [
    { label: '总订单', value: String(stats?.totalOrders ?? 0) },
    { label: '已完成', value: String(stats?.completedOrders ?? 0) },
    { label: '菜品记录', value: String(stats?.totalReviews ?? 0) },
    { label: '照片', value: String(stats?.photoReviews ?? 0) }
  ]
})

useDidShow(() => {
  void loadActivity()
})

async function loadActivity () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await householdSpaceStore.loadActivity()
  } catch {
    return
  }
}

function getReviewImage (review: HouseholdActivityReview) {
  return review.photoUrl || review.dishImageUrl || ''
}

function getActivityOrderImageKey (order: HouseholdActivityOrder) {
  return getImageCacheKey('activity-order', order.id, order.previewImageUrl)
}

function getActivityOrderImageSrc (order: HouseholdActivityOrder) {
  return getDisplayImageUrl(order.previewImageUrl, order.id)
}

function shouldShowActivityOrderImage (order: HouseholdActivityOrder) {
  return Boolean(order.previewImageUrl) && !hasImageFailed(getActivityOrderImageKey(order))
}

function getReviewImageKey (review: HouseholdActivityReview) {
  return getImageCacheKey('activity-review', review.id, getReviewImage(review), review.updatedAt)
}

function getReviewImageSrc (review: HouseholdActivityReview) {
  return getDisplayImageUrl(getReviewImage(review), review.updatedAt || review.id)
}

function shouldShowReviewImage (review: HouseholdActivityReview) {
  return Boolean(getReviewImage(review)) && !hasImageFailed(getReviewImageKey(review))
}

function previewReviewPhoto (review: HouseholdActivityReview) {
  if (!review.photoUrl) {
    Taro.showToast({
      title: '这条记录没有照片',
      icon: 'none'
    })
    return
  }

  const urls = recentReviews.value
    .map(item => item.photoUrl)
    .filter((photoUrl): photoUrl is string => Boolean(photoUrl))

  Taro.previewImage({
    current: review.photoUrl,
    urls: urls.length > 0 ? urls : [review.photoUrl]
  })
}

function formatActivityDate (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '最近'

  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}月${day}日 ${hour}:${minute}`
}
</script>

<style lang="scss">
.discover-page {
  padding-bottom: 28rpx;
}

.discover-state {
  display: flex;
  min-height: 720rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 56rpx;
  text-align: center;
}

.discover-state__icon {
  color: var(--text-muted);
}

.discover-state__title,
.discover-state__desc {
  display: block;
}

.discover-state__title {
  margin-top: 18rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.discover-state__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.discover-state__action {
  margin-top: 28rpx;
  padding: 14rpx 30rpx;
  border: 4rpx solid var(--primary);
  border-radius: 18rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.14);
}

.activity-hero {
  position: relative;
  overflow: hidden;
  margin: 8rpx 32rpx 8rpx;
  padding: 32rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
}

.activity-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
  box-shadow: 6rpx 6rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.activity-hero::after {
  content: '';
  position: absolute;
  right: 18rpx;
  bottom: 14rpx;
  width: 108rpx;
  height: 82rpx;
  border-radius: 52% 48% 58% 42%;
  background:
    radial-gradient(circle at 32% 46%, rgba(247, 168, 189, 0.42) 0 13rpx, transparent 14rpx),
    radial-gradient(circle at 62% 34%, rgba(255, 226, 232, 0.78) 0 15rpx, transparent 16rpx);
  opacity: 0.62;
  pointer-events: none;
}

.activity-hero__title-row,
.activity-hero__subtitle,
.activity-stats {
  position: relative;
  z-index: 1;
}

.activity-hero__title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  color: var(--primary);
}

.activity-hero__eyebrow,
.activity-hero__title,
.activity-hero__subtitle {
  display: block;
}

.activity-hero__eyebrow {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.activity-hero__title {
  margin-top: 8rpx;
  color: var(--text);
  font-size: 36rpx;
  font-weight: 800;
}

.activity-hero__subtitle {
  margin-top: 16rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.activity-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 24rpx;
}

.activity-stat {
  min-width: 0;
  padding: 18rpx 6rpx;
  border: 3rpx solid var(--border);
  border-radius: 8rpx 24rpx 24rpx 8rpx;
  background: rgba(255, 250, 250, 0.74);
  text-align: center;
}

.activity-stat__value {
  display: block;
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 800;
}

.activity-stat__label {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 19rpx;
}

.activity-list,
.review-grid {
  padding: 0 32rpx;
}

.order-activity,
.review-activity {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 20rpx;
  padding: 20rpx;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
}

.order-activity::before,
.review-activity::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.order-activity__image,
.review-activity__image {
  position: relative;
  z-index: 1;
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
  border: 3rpx solid var(--border);
  border-radius: 12rpx 28rpx 28rpx 12rpx;
  background: var(--gray-bg);
}

.order-activity__image--empty,
.review-activity__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.order-activity__body,
.review-activity__body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.order-activity__head,
.review-activity__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.order-activity__title,
.order-activity__meta,
.order-activity__meal,
.review-activity__name,
.review-activity__note,
.review-activity__date {
  display: block;
}

.order-activity__title,
.review-activity__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-activity__status,
.review-activity__rating {
  flex-shrink: 0;
  padding: 5rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.order-activity__status--done {
  background: var(--green-bg);
  color: var(--text);
}

.order-activity__status--cancelled {
  background: var(--gray-bg);
  color: var(--text-muted);
}

.order-activity__meta,
.order-activity__meal,
.review-activity__note,
.review-activity__date {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.order-activity__meal {
  color: var(--text-muted);
}

.review-activity--photo {
  background: var(--surface);
}

.review-activity__note--muted {
  color: var(--text-muted);
}

.review-activity__arrow {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  color: var(--text-muted);
}

.activity-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  margin: 0 32rpx 20rpx;
  padding: 56rpx 24rpx;
  border: 4rpx solid var(--border);
  border-radius: 16rpx 40rpx 40rpx 16rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
  color: var(--text-muted);
  font-size: 24rpx;
  text-align: center;
}

.discover-spacer {
  height: 32rpx;
}
</style>
