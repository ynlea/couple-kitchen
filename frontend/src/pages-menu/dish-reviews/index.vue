<template>
  <page-shell
    show-back
    :back-title="dishName ? `${dishName}的评价` : '全部评价'"
    :back-fallback-url="dishId ? buildDishDetailRoute(dishId) : MENU_ROUTE"
    @scrolltolower="loadNextPage"
  >
    <view class="reviews-page">
      <!-- 顶部好评率总览卡 -->
      <view class="reviews-overview journal-card">
        <view class="washi-strip" />
        <view class="reviews-overview__orb" />

        <view class="reviews-overview__top">
          <view class="reviews-overview__copy">
            <text class="reviews-overview__title">{{ dishName || '菜品评价' }}</text>
            <text v-if="summary" class="reviews-overview__count">共 {{ summary.total }} 条历史评价</text>
          </view>
          <view v-if="summary && summary.total > 0" class="reviews-overview__rate">
            <text class="reviews-overview__rate-num">{{ likePercent }}%</text>
            <text class="reviews-overview__rate-label">很喜欢</text>
          </view>
        </view>

        <view v-if="summary && summary.total > 0" class="reviews-overview__bar">
          <view
            v-if="ratingRatios.like > 0"
            class="reviews-overview__seg reviews-overview__seg--like"
            :style="{ width: `${ratingRatios.like}%` }"
          />
          <view
            v-if="ratingRatios.normal > 0"
            class="reviews-overview__seg reviews-overview__seg--normal"
            :style="{ width: `${ratingRatios.normal}%` }"
          />
          <view
            v-if="ratingRatios.adjust > 0"
            class="reviews-overview__seg reviews-overview__seg--adjust"
            :style="{ width: `${ratingRatios.adjust}%` }"
          />
        </view>
      </view>

      <!-- 筛选条 -->
      <scroll-view class="review-filters" :scroll-x="true" :show-scrollbar="false">
        <view class="review-filters__row" aria-label="评价筛选" role="tablist">
          <view
            v-for="filter in filters"
            :key="filter.value || 'all'"
            class="review-filter"
            :class="{ 'review-filter--active': activeRating === filter.value }"
            :aria-label="`${filter.label}${summary ? ` ${getFilterCount(filter.value)} 条` : ''}`"
            :aria-selected="activeRating === filter.value"
            role="tab"
            @tap="selectFilter(filter.value)"
          >
            <line-icon :name="filter.icon" size="30rpx" />
            <text>{{ filter.label }}</text>
            <text v-if="summary" class="review-filter__count">{{ getFilterCount(filter.value) }}</text>
          </view>
        </view>
      </scroll-view>

      <view v-if="routeError" class="reviews-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="reviews-state__title">无法打开评价记录</text>
        <text class="reviews-state__desc">{{ routeError }}</text>
      </view>

      <view v-else-if="isInitialLoading" class="reviews-state journal-card">
        <view class="washi-strip" />
        <line-icon name="deco-rating" size="72rpx" />
        <text class="reviews-state__title">评价加载中…</text>
      </view>

      <view v-else-if="initialError" class="reviews-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="reviews-state__title">评价加载失败</text>
        <text class="reviews-state__desc">{{ initialError }}</text>
        <button class="reviews-state__action" @tap="retryCurrentFilter">重试</button>
      </view>

      <view v-else-if="reviews.length === 0" class="reviews-state journal-card">
        <view class="washi-strip" />
        <line-icon name="deco-cluster" size="88rpx" />
        <text class="reviews-state__title">{{ activeFilterLabel }}还没有记录</text>
        <text class="reviews-state__desc">换一个筛选看看吧</text>
      </view>

      <view v-else class="reviews-list">
        <dish-review-item
          v-for="review in reviews"
          :key="review.id"
          :review="review"
          @preview="previewReviewPhoto"
        />

        <view v-if="isLoadingMore" class="reviews-more">正在加载更多…</view>
        <view v-else-if="loadMoreError" class="reviews-more reviews-more--error">
          <text>{{ loadMoreError }}</text>
          <button class="reviews-more__action" @tap="loadNextPage">重试</button>
        </view>
        <view v-else-if="!hasMore" class="reviews-more">已经看完全部评价</view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import { buildDishDetailRoute, MENU_ROUTE } from '../../constants/navigation'
import { useDishContentStore } from '../../stores/dish-content'
import type { DishReview, DishReviewRating, DishReviewSummaryCounts } from '../../types/dish-review'
import { isDishReviewRating } from '../../types/dish-review'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { getDisplayImageUrl } from '../../utils/image-url'
import DishReviewItem from '../components/dish-review-item.vue'

type ReviewFilter = DishReviewRating | null

const filters: Array<{ value: ReviewFilter, label: string, icon: IconName }> = [
  { value: null, label: '全部', icon: 'deco-rating' },
  { value: 'like', label: DISH_REVIEW_RATING_LABELS.like, icon: 'heart' },
  { value: 'normal', label: DISH_REVIEW_RATING_LABELS.normal, icon: 'star' },
  { value: 'adjust', label: DISH_REVIEW_RATING_LABELS.adjust, icon: 'edit' }
]

const dishContentStore = useDishContentStore()
const routeParams = Taro.getCurrentInstance().router?.params
const dishId = typeof routeParams?.dishId === 'string' ? routeParams.dishId.trim() : ''
const initialRatingValue = typeof routeParams?.rating === 'string' ? routeParams.rating.trim() : ''
const activeRating = ref<ReviewFilter>(isDishReviewRating(initialRatingValue) ? initialRatingValue : null)
const cachedDish = dishId ? dishContentStore.getCachedDish(dishId) : null
const cachedSummary = dishId ? dishContentStore.getCachedSummary(dishId, 1) : null
const cachedPage = dishId ? dishContentStore.getCachedReviewPage(dishId, activeRating.value) : null
const dishName = ref(cachedDish?.name ?? '')
const summary = ref<DishReviewSummaryCounts | null>(cachedSummary?.summary ?? null)
const reviews = ref<DishReview[]>(cachedPage?.items ?? [])
const nextCursor = ref<string | null>(cachedPage?.nextCursor ?? null)
const hasMore = ref(cachedPage?.hasMore ?? false)
const isInitialLoading = ref(Boolean(dishId) && !cachedPage)
const isLoadingMore = ref(false)
const initialError = ref('')
const loadMoreError = ref('')
const routeError = ref('')
let requestVersion = 0

const activeFilterLabel = computed(() => {
  return filters.find(filter => filter.value === activeRating.value)?.label ?? '当前筛选'
})

const ratingRatios = computed(() => {
  const total = summary.value?.total ?? 0
  if (total <= 0 || !summary.value) return { like: 0, normal: 0, adjust: 0 }
  return {
    like: Math.round((summary.value.like / total) * 100),
    normal: Math.round((summary.value.normal / total) * 100),
    adjust: Math.round((summary.value.adjust / total) * 100)
  }
})

const likePercent = computed(() => ratingRatios.value.like)

void initializePage()

async function initializePage () {
  if (!dishId) {
    routeError.value = '菜品参数无效'
    isInitialLoading.value = false
    return
  }
  if (initialRatingValue && !isDishReviewRating(initialRatingValue)) {
    routeError.value = '评价筛选参数无效'
    isInitialLoading.value = false
    return
  }

  try {
    const allowed = await ensureMainPageAccess()
    if (!allowed) return

    void loadDishIdentity()
    void loadSummary()
    void reloadCurrentFilter()
  } catch (error) {
    routeError.value = error instanceof Error ? error.message : '访问状态校验失败'
    isInitialLoading.value = false
  }
}

async function loadDishIdentity () {
  try {
    dishName.value = (await dishContentStore.loadDish(dishId)).name
  } catch {
    if (!dishName.value) dishName.value = ''
  }
}

async function loadSummary () {
  try {
    summary.value = (await dishContentStore.loadSummary(dishId, 1)).summary
  } catch {
    if (!summary.value) summary.value = null
  }
}

function selectFilter (rating: ReviewFilter) {
  if (activeRating.value === rating) return
  triggerLightHaptic()
  activeRating.value = rating
  void reloadCurrentFilter()
}

async function reloadCurrentFilter (force = false) {
  const version = ++requestVersion
  const cached = dishContentStore.getCachedReviewPage(dishId, activeRating.value)
  if (cached) {
    applyPage(cached)
  } else {
    reviews.value = []
    nextCursor.value = null
    hasMore.value = false
  }
  initialError.value = ''
  loadMoreError.value = ''
  isLoadingMore.value = false
  isInitialLoading.value = !cached

  try {
    const page = await dishContentStore.loadReviewPage(dishId, activeRating.value, { force })
    if (version !== requestVersion) return
    applyPage(page)
  } catch (error) {
    if (version !== requestVersion) return
    initialError.value = error instanceof Error ? error.message : '评价加载失败'
  } finally {
    if (version === requestVersion) isInitialLoading.value = false
  }
}

async function loadNextPage () {
  if (isInitialLoading.value || isLoadingMore.value || !hasMore.value || !nextCursor.value) return
  const version = requestVersion
  const cursor = nextCursor.value
  isLoadingMore.value = true
  loadMoreError.value = ''

  try {
    const page = await dishContentStore.loadNextReviewPage(dishId, activeRating.value, cursor)
    if (version !== requestVersion) return
    applyPage(page)
  } catch (error) {
    if (version !== requestVersion) return
    loadMoreError.value = error instanceof Error ? error.message : '继续加载失败'
  } finally {
    if (version === requestVersion) isLoadingMore.value = false
  }
}

function uniqueReviews (items: DishReview[]) {
  const seen = new Set<string>()
  return items.filter(review => {
    if (seen.has(review.id)) return false
    seen.add(review.id)
    return true
  })
}

function applyPage (page: { items: DishReview[]; nextCursor: string | null; hasMore: boolean }) {
  reviews.value = uniqueReviews(page.items)
  nextCursor.value = page.nextCursor
  hasMore.value = page.hasMore
}

function retryCurrentFilter () {
  void reloadCurrentFilter(true)
}

function getFilterCount (rating: ReviewFilter) {
  if (!summary.value) return 0
  return rating ? summary.value[rating] : summary.value.total
}

function previewReviewPhoto (review: DishReview) {
  if (!review.photoUrl) return
  const urls = reviews.value
    .map(item => getDisplayImageUrl(item.photoUrl, item.updatedAt || item.id))
    .filter(Boolean)
  Taro.previewImage({ current: getDisplayImageUrl(review.photoUrl, review.updatedAt || review.id), urls })
}
</script>

<style lang="scss">
.reviews-page {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  gap: 18rpx;
  padding: 16rpx 28rpx calc(50rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.reviews-overview {
  position: relative;
  overflow: hidden;
  padding: 26rpx 24rpx 22rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.reviews-overview__orb {
  position: absolute;
  top: -54rpx;
  right: -30rpx;
  width: 190rpx;
  height: 190rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.reviews-overview__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.reviews-overview__copy {
  flex: 1;
  min-width: 0;
}

.reviews-overview__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reviews-overview__count {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
}

.reviews-overview__rate {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
}

.reviews-overview__rate-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1;
}

.reviews-overview__rate-label {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.reviews-overview__bar {
  position: relative;
  z-index: 2;
  display: flex;
  height: 12rpx;
  gap: 4rpx;
  margin-top: 18rpx;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.reviews-overview__seg {
  height: 100%;
  border-radius: var(--radius-pill);
}

.reviews-overview__seg--like {
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
}

.reviews-overview__seg--normal {
  background: var(--primary-light);
}

.reviews-overview__seg--adjust {
  background: var(--accent);
}

.review-filters {
  width: 100%;
  white-space: nowrap;
}

.review-filters__row {
  display: inline-flex;
  gap: 12rpx;
  padding: 4rpx 2rpx;
}

.review-filter {
  display: inline-flex;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 8rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.review-filter--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.review-filter__count {
  font-family: var(--font-num);
  font-size: 20rpx;
  opacity: 0.85;
}

.reviews-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 64rpx 28rpx 52rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.reviews-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.reviews-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.reviews-state__action {
  height: 64rpx;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 64rpx;
}

.reviews-state__action::after,
.reviews-more__action::after {
  border: 0;
}

.reviews-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.reviews-more {
  padding: 18rpx 0 8rpx;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-align: center;
}

.reviews-more--error {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: var(--danger);
}

.reviews-more__action {
  height: 52rpx;
  margin: 0;
  padding: 0 22rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 52rpx;
}
</style>
