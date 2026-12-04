<template>
  <page-shell
    show-back
    :back-title="dishName ? `${dishName}的评价` : '全部评价'"
    :back-fallback-url="dishId ? buildDishDetailRoute(dishId) : MENU_ROUTE"
    @scrolltolower="loadNextPage"
  >
    <view class="reviews-page">
      <view class="reviews-heading">
        <line-icon class="reviews-heading__flower" name="deco-cluster" size="104rpx" />
        <view class="reviews-heading__copy">
          <text class="reviews-heading__title">{{ dishName || '菜品评价' }}</text>
          <text v-if="summary" class="reviews-heading__count">共 {{ summary.total }} 条历史评价</text>
        </view>
        <line-icon class="reviews-heading__divider" name="deco-divider" size="148rpx" />
      </view>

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
            <line-icon :name="filter.icon" size="34rpx" />
            <text>{{ filter.label }}</text>
            <text v-if="summary" class="review-filter__count">{{ getFilterCount(filter.value) }}</text>
            <line-icon
              v-if="activeRating === filter.value"
              class="review-filter__active-line"
              name="deco-divider"
              size="74rpx"
            />
          </view>
        </view>
      </scroll-view>

      <view v-if="routeError" class="reviews-state">
        <line-icon name="info" size="72rpx" />
        <text class="reviews-state__title">无法打开评价记录</text>
        <text class="reviews-state__desc">{{ routeError }}</text>
      </view>

      <view v-else-if="isInitialLoading" class="reviews-state">
        <line-icon name="deco-rating" size="72rpx" />
        <text class="reviews-state__title">评价加载中</text>
      </view>

      <view v-else-if="initialError" class="reviews-state">
        <line-icon name="info" size="72rpx" />
        <text class="reviews-state__title">评价加载失败</text>
        <text class="reviews-state__desc">{{ initialError }}</text>
        <button class="reviews-state__action" @tap="retryCurrentFilter">重试</button>
      </view>

      <view v-else-if="reviews.length === 0" class="reviews-state">
        <line-icon name="deco-cluster" size="96rpx" />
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
  min-height: 100%;
  padding: 10rpx 28rpx calc(54rpx + env(safe-area-inset-bottom));
  background: transparent;
}

.reviews-heading {
  position: relative;
  min-height: 120rpx;
  overflow: hidden;
  padding: 20rpx 96rpx 26rpx 8rpx;
  border-bottom: 2rpx dashed var(--border-soft);
}

.reviews-heading__copy {
  position: relative;
  z-index: 2;
}

.reviews-heading__flower {
  position: absolute;
  top: 14rpx;
  right: 6rpx;
  opacity: 0.56;
  pointer-events: none;
}

.reviews-heading__divider {
  display: none;
}

.reviews-heading__title,
.reviews-heading__count {
  display: block;
}

.reviews-heading__title {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 600;
  line-height: 1.3;
}

.reviews-heading__count {
  margin-top: 8rpx;
  color: var(--text-muted);
  font-family: var(--font-num);
  font-size: 23rpx;
}

.review-filters {
  width: 100%;
  padding: 18rpx 0 22rpx;
  white-space: nowrap;
}

.review-filters__row {
  display: inline-flex;
  gap: 12rpx;
}

.review-filter {
  position: relative;
  display: flex;
  min-width: 128rpx;
  height: 62rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 0 22rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 23rpx;
}

.review-filter--active {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.review-filter__active-line {
  display: none;
}

.review-filter__count {
  color: var(--text-muted);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.review-filter--active .review-filter__count {
  color: var(--primary-strong);
}

.reviews-list {
  padding: 6rpx 0 18rpx;
}

.reviews-state {
  display: flex;
  min-height: 480rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: var(--text-muted);
  text-align: center;
}

.reviews-state__title,
.reviews-state__desc {
  display: block;
}

.reviews-state__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
}

.reviews-state__desc {
  max-width: 540rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.reviews-state__action,
.reviews-more__action {
  margin-top: 10rpx;
  padding: 14rpx 34rpx;
  border: 2rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
}

.reviews-more {
  display: flex;
  min-height: 112rpx;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  color: var(--text-muted);
  font-size: 22rpx;
}

.reviews-more--error {
  flex-direction: column;
  color: var(--text-secondary);
}
</style>
