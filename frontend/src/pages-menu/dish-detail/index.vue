<template>
  <page-shell
    show-back
    immersive
    :back-title="dish?.name || '菜品详情'"
    :back-fallback-url="MENU_ROUTE"
    :compact-title-threshold="heroCompactThreshold"
  >
    <view v-if="isDishLoading" class="detail-state detail-state--hero">
      <line-icon name="hot-dish" size="96rpx" />
      <text class="detail-state__title">菜品详情加载中</text>
    </view>

    <view v-else-if="dishError || !dish" class="detail-state detail-state--hero">
      <line-icon name="info" size="96rpx" />
      <text class="detail-state__title">这道菜暂时无法查看</text>
      <text class="detail-state__desc">{{ dishError || '菜品可能已下架或不存在' }}</text>
      <button class="detail-state__action" @tap="retryDish">重新加载</button>
    </view>

    <view v-else class="dish-detail-page">
      <view class="dish-hero">
        <swiper
          v-if="gallery.length > 0"
          class="dish-hero__swiper"
          :current="activeImageIndex"
          :circular="false"
          @change="handleSwiperChange"
        >
          <swiper-item v-for="(imageItem, index) in gallery" :key="imageItem.id">
            <image
              v-if="!hasImageFailed(getOfficialImageKey(imageItem))"
              class="dish-hero__image"
              :src="getOfficialImageSrc(imageItem)"
              mode="aspectFill"
              :aria-label="`预览第 ${index + 1} 张菜品图片`"
              role="button"
              @tap="previewGallery(index)"
              @error="markImageFailed(getOfficialImageKey(imageItem))"
            />
            <view v-else class="dish-hero__empty">
              <line-icon name="photo-frame" size="88rpx" />
              <text>图片暂时无法显示</text>
            </view>
          </swiper-item>
        </swiper>
        <view v-else class="dish-hero__empty">
          <line-icon name="photo-frame" size="96rpx" />
          <text>还没有上传菜品图片</text>
        </view>
        <text v-if="gallery.length > 1" class="dish-hero__counter">{{ activeImageIndex + 1 }} / {{ gallery.length }}</text>
      </view>

      <scroll-view v-if="gallery.length > 1" class="dish-thumbnails" :scroll-x="true" :show-scrollbar="false">
        <view class="dish-thumbnails__row">
          <view
            v-for="(imageItem, index) in gallery"
            :key="imageItem.id"
            class="dish-thumbnail"
            :class="{ 'dish-thumbnail--active': index === activeImageIndex }"
            :aria-label="`查看第 ${index + 1} 张菜品图片`"
            :aria-selected="index === activeImageIndex"
            role="button"
            @tap="activeImageIndex = index"
          >
            <image
              v-if="!hasImageFailed(getOfficialImageKey(imageItem))"
              class="dish-thumbnail__image"
              :src="getOfficialImageSrc(imageItem)"
              mode="aspectFill"
              @error="markImageFailed(getOfficialImageKey(imageItem))"
            />
            <line-icon v-else name="photo-frame" size="42rpx" />
          </view>
        </view>
      </scroll-view>

      <view class="dish-intro">
        <line-icon class="dish-intro__flower" name="deco-dish" size="112rpx" />
        <line-icon class="dish-intro__petal" name="deco-petal" size="38rpx" />
        <text class="dish-intro__name">{{ dish.name }}</text>
        <view v-if="dish.tags.length > 0" class="dish-intro__tags">
          <text v-for="tag in dish.tags" :key="tag" class="dish-intro__tag">{{ tag }}</text>
        </view>
        <text class="dish-intro__description">{{ dish.description || '还没有添加菜品介绍' }}</text>
      </view>

      <view v-if="isSampleDish && sampleDetailInfo" class="sample-recipe">
        <view class="sample-recipe__head">
          <line-icon name="note" size="40rpx" />
          <text class="sample-recipe__title">示例做法</text>
        </view>
        <view class="sample-recipe__steps">
          <text
            v-for="(step, index) in sampleDetailInfo.steps"
            :key="step"
            class="sample-recipe__step"
          >{{ index + 1 }}. {{ step }}</text>
        </view>
        <text class="sample-recipe__tips">小贴士：{{ sampleDetailInfo.tips }}</text>
      </view>

      <view class="review-section">
        <view class="review-section__head">
          <view class="review-section__heading-copy">
            <line-icon name="deco-rating" size="48rpx" />
            <view>
              <text class="review-section__title">历史评价</text>
              <text v-if="reviewSummary" class="review-section__total">共 {{ reviewSummary.summary.total }} 条</text>
            </view>
          </view>
          <view v-if="reviewSummary && reviewSummary.summary.total > 3" class="review-section__all" aria-label="查看全部历史评价" role="button" @tap="openAllReviews()">
            <text>查看全部</text>
            <line-icon name="arrow-right" size="32rpx" />
          </view>
        </view>

        <view v-if="reviewSummary" class="review-stats">
          <view
            v-for="item in ratingStats"
            :key="item.rating"
            class="review-stat"
            :aria-label="`${item.label} ${item.count} 条，查看对应评价`"
            role="button"
            @tap="openAllReviews(item.rating)"
          >
            <line-icon :name="getRatingIcon(item.rating)" size="42rpx" />
            <text class="review-stat__count">{{ item.count }}</text>
            <text class="review-stat__label">{{ item.label }}</text>
          </view>
        </view>

        <view v-if="isSampleDish" class="review-state review-state--empty">
          <line-icon name="deco-cluster" size="84rpx" />
          <text>登录后可以看到你们的真实评价</text>
        </view>
        <view v-else-if="isReviewLoading" class="review-state">
          <text>正在加载最近评价…</text>
        </view>
        <view v-else-if="reviewError" class="review-state">
          <line-icon name="info" size="56rpx" />
          <text>{{ reviewError }}</text>
          <button class="review-state__action" @tap="retryReviewSummary">重试</button>
        </view>
        <view v-else-if="reviewSummary && reviewSummary.recent.length > 0" class="review-list">
          <dish-review-item
            v-for="review in reviewSummary.recent"
            :key="review.id"
            :review="review"
            @preview="previewReviewPhoto"
          />
        </view>
        <view v-else class="review-state review-state--empty">
          <line-icon name="deco-cluster" size="84rpx" />
          <text>还没有这道菜的评价</text>
        </view>
      </view>
    </view>

    <template v-if="dish" #floating>
      <view class="detail-cart-action">
        <view class="detail-stepper">
          <view
            class="detail-stepper__button"
            :class="{ 'detail-stepper__button--disabled': dishCount <= 0 }"
            aria-label="减少一份"
            :aria-disabled="dishCount <= 0"
            role="button"
            @tap="decreaseDish"
          >
            <line-icon name="quantity-minus-deco" size="58rpx" />
          </view>
          <text class="detail-stepper__count" :aria-label="`当前数量 ${dishCount}`">{{ dishCount }}</text>
          <view class="detail-stepper__button" aria-label="增加一份" role="button" @tap="addDish">
            <line-icon name="quantity-add-deco" size="58rpx" />
          </view>
        </view>
        <button class="detail-cart-action__button" @tap="addDish">
          {{ dishCount > 0 ? '再加一份' : '加入菜单' }}
        </button>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import { buildDishReviewsRoute, MENU_ROUTE } from '../../constants/navigation'
import { SAMPLE_DISH_DETAILS, SAMPLE_MENU_CATEGORIES, type SampleDishDetailInfo } from '../../constants/sample-menu'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { useAuthStore } from '../../stores/auth'
import { useCartStore } from '../../stores/cart'
import { useDishContentStore } from '../../stores/dish-content'
import type { DishReview, DishReviewRating, DishReviewSummary } from '../../types/dish-review'
import type { DishDetail, DishImage } from '../../types/dish'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import { requireLogin } from '../../utils/require-login'
import DishReviewItem from '../components/dish-review-item.vue'

const cartStore = useCartStore()
const authStore = useAuthStore()
const dishContentStore = useDishContentStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const dishId = getDishIdFromRoute()
const dish = ref<DishDetail | null>(dishId ? dishContentStore.getCachedDish(dishId) : null)
const reviewSummary = ref<DishReviewSummary | null>(dishId ? dishContentStore.getCachedSummary(dishId, 3) : null)
const isDishLoading = ref(Boolean(dishId) && !dish.value)
const isReviewLoading = ref(Boolean(dishId) && !reviewSummary.value)
const dishError = ref('')
const reviewError = ref('')
const activeImageIndex = ref(0)
// 游客浏览示例菜品时展示内置做法/贴士
const isSampleDish = computed(() => Boolean(dish.value?.id.startsWith('sample-')))
const sampleDetailInfo = computed<SampleDishDetailInfo | null>(() => {
  return isSampleDish.value && dish.value ? SAMPLE_DISH_DETAILS[dish.value.id] ?? null : null
})
const heroCompactThreshold = getHeroCompactThreshold()

const gallery = computed<DishImage[]>(() => {
  if (!dish.value) return []
  const images = dish.value.images
    .filter(imageItem => Boolean(imageItem.imageUrl?.trim()))
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .slice(0, 6)

  if (images.length > 0 || !dish.value.imageUrl) return images
  return [{ id: `cover-${dish.value.id}`, imageUrl: dish.value.imageUrl, sortOrder: 0 }]
})

const dishCount = computed(() => dish.value ? cartStore.countMap[dish.value.id] ?? 0 : 0)
const ratingStats = computed(() => {
  const summary = reviewSummary.value?.summary
  return (['like', 'normal', 'adjust'] as DishReviewRating[]).map(rating => ({
    rating,
    label: DISH_REVIEW_RATING_LABELS[rating],
    count: summary?.[rating] ?? 0
  }))
})

void initializePage()

async function initializePage () {
  if (!dishId) {
    dishError.value = '菜品参数无效'
    isDishLoading.value = false
    isReviewLoading.value = false
    return
  }

  try {
    const allowed = await ensureMainPageAccess({ allowGuest: true })
    if (!allowed) return

    if (!authStore.isAuthenticated) {
      loadSampleDish()
      return
    }

    void loadDish()
    void loadReviewSummary()
  } catch (error) {
    const message = error instanceof Error ? error.message : '访问状态校验失败'
    dishError.value = message
    reviewError.value = message
    isDishLoading.value = false
    isReviewLoading.value = false
  }
}

async function loadDish (force = false) {
  if (!dishId) return
  isDishLoading.value = !dish.value
  dishError.value = ''
  try {
    dish.value = await dishContentStore.loadDish(dishId, { force })
    activeImageIndex.value = 0
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) dish.value = null
    dishError.value = getDishErrorMessage(error)
  } finally {
    isDishLoading.value = false
  }
}

async function loadReviewSummary (force = false) {
  if (!dishId) return
  isReviewLoading.value = !reviewSummary.value
  reviewError.value = ''
  try {
    reviewSummary.value = await dishContentStore.loadSummary(dishId, 3, { force })
  } catch (error) {
    reviewError.value = error instanceof Error ? error.message : '评价加载失败'
  } finally {
    isReviewLoading.value = false
  }
}

function retryDish () {
  if (isSampleDish.value) {
    loadSampleDish()
    return
  }
  void loadDish(true)
}

/** 游客态:从本地示例数据构建菜品详情,不发任何请求 */
function loadSampleDish () {
  if (!dishId) return
  const category = SAMPLE_MENU_CATEGORIES.find(item => item.dishes.some(dishItem => dishItem.id === dishId))
  const sampleDish = category?.dishes.find(dishItem => dishItem.id === dishId)
  if (!sampleDish) {
    dishError.value = '示例菜品不存在'
    isDishLoading.value = false
    isReviewLoading.value = false
    return
  }

  dish.value = { ...sampleDish, images: [] }
  reviewSummary.value = null
  isDishLoading.value = false
  isReviewLoading.value = false
}

function retryReviewSummary () {
  void loadReviewSummary(true)
}

function getDishIdFromRoute () {
  const value = Taro.getCurrentInstance().router?.params?.dishId
  return typeof value === 'string' ? value.trim() : ''
}

function getHeroCompactThreshold () {
  try {
    return Taro.getSystemInfoSync().windowWidth * 0.74
  } catch {
    return 280
  }
}

function getDishErrorMessage (error: unknown) {
  if (error instanceof ApiError && error.statusCode === 404) {
    return '菜品可能已下架或不存在'
  }
  return error instanceof Error ? error.message : '菜品加载失败'
}

function handleSwiperChange (event: { detail?: { current?: number } }) {
  const current = event.detail?.current
  if (typeof current === 'number') activeImageIndex.value = current
}

function getOfficialImageKey (imageItem: DishImage) {
  return getImageCacheKey('dish-image', imageItem.id, imageItem.imageUrl)
}

function getOfficialImageSrc (imageItem: DishImage) {
  return getDisplayImageUrl(imageItem.imageUrl, imageItem.id)
}

function previewGallery (index: number) {
  const urls = gallery.value.map(getOfficialImageSrc).filter(Boolean)
  if (urls.length === 0) return
  Taro.previewImage({ current: urls[index] ?? urls[0], urls })
}

function previewReviewPhoto (review: DishReview) {
  if (!review.photoUrl || !reviewSummary.value) return
  const urls = reviewSummary.value.recent
    .map(item => getDisplayImageUrl(item.photoUrl, item.updatedAt || item.id))
    .filter(Boolean)
  Taro.previewImage({ current: getDisplayImageUrl(review.photoUrl, review.updatedAt || review.id), urls })
}

function openAllReviews (rating?: DishReviewRating) {
  if (!dish.value) return
  if (isSampleDish.value) {
    void requireLogin('查看评价')
    return
  }
  Taro.navigateTo({ url: buildDishReviewsRoute(dish.value.id, rating) })
}

function getRatingIcon (rating: DishReviewRating): IconName {
  if (rating === 'like') return 'heart'
  if (rating === 'normal') return 'star'
  return 'edit'
}

async function addDish () {
  if (!dish.value) return

  const wasGuest = !authStore.isAuthenticated
  if (wasGuest && !(await requireLogin('点单'))) return
  // 游客登录成功后示例菜品不写入真实购物车
  if (wasGuest) return
  cartStore.addDish(dish.value)
}

function decreaseDish () {
  if (dish.value && dishCount.value > 0) cartStore.changeQuantity(dish.value.id, -1)
}
</script>

<style lang="scss">
.dish-detail-page {
  min-height: 100%;
  padding-bottom: calc(190rpx + env(safe-area-inset-bottom));
  background: var(--bg);
}

.sample-recipe {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin: 0 32rpx 24rpx;
  padding: 28rpx 30rpx;
  border: 2rpx solid var(--border);
  border-radius: var(--radius);
  background: var(--card);
}

.sample-recipe__head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.sample-recipe__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: bold;
}

.sample-recipe__steps {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.sample-recipe__step {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
}

.sample-recipe__tips {
  padding-top: 12rpx;
  border-top: 2rpx dashed var(--border);
  color: var(--text-muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.detail-state {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  padding: 180rpx 56rpx;
  color: var(--text-muted);
  text-align: center;
}

.detail-state__title,
.detail-state__desc {
  display: block;
}

.detail-state__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.detail-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.detail-state__action,
.review-state__action {
  margin-top: 12rpx;
  padding: 14rpx 36rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.dish-hero,
.dish-hero__swiper,
.dish-hero__empty {
  width: 100%;
  height: 75vw;
  min-height: 500rpx;
  max-height: 620rpx;
}

.dish-hero {
  position: relative;
  overflow: hidden;
  background: var(--paper-warm);
}

.dish-hero__image {
  width: 100%;
  height: 100%;
}

.dish-hero__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: var(--text-muted);
  font-size: 24rpx;
}

.dish-hero__counter {
  position: absolute;
  right: 28rpx;
  bottom: 24rpx;
  min-width: 76rpx;
  padding: 8rpx 18rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-family: var(--font-num);
  font-size: 22rpx;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.dish-thumbnails {
  width: 100%;
  padding: 18rpx 0;
  border-bottom: 2rpx dashed var(--border-soft);
  background: var(--card);
  white-space: nowrap;
}

.dish-thumbnails__row {
  display: inline-flex;
  gap: 14rpx;
  padding: 0 28rpx;
}

.dish-thumbnail {
  display: flex;
  width: 104rpx;
  height: 82rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 3rpx solid transparent;
  border-radius: 14rpx;
  background: var(--paper-warm);
  color: var(--text-muted);
  transition: border-color 140ms ease, transform 140ms ease;
}

.dish-thumbnail--active {
  border-color: var(--primary);
  box-shadow: var(--card-shadow-sm);
  transform: translateY(-2rpx);
}

.dish-thumbnail__image {
  width: 100%;
  height: 100%;
}

.dish-intro,
.review-section {
  padding: 34rpx 30rpx;
}

.dish-intro {
  position: relative;
  overflow: hidden;
  padding-top: 38rpx;
  border-bottom: 2rpx dashed var(--border-soft);
  background: var(--card);
}

.dish-intro__flower {
  display: none;
}

.dish-intro__petal {
  position: absolute;
  top: 22rpx;
  right: 32rpx;
  opacity: 0.72;
  pointer-events: none;
}

.dish-intro__name,
.dish-intro__description {
  display: block;
}

.dish-intro__name {
  position: relative;
  z-index: 2;
  color: var(--text);
  font-size: 40rpx;
  font-weight: 600;
  line-height: 1.3;
}

.dish-intro__tags {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 18rpx;
}

.dish-intro__tag {
  padding: 6rpx 18rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 500;
}

.dish-intro__description {
  position: relative;
  z-index: 2;
  margin-top: 22rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
  line-height: 1.72;
  word-break: break-word;
}

.review-section {
  padding-top: 36rpx;
  background: transparent;
}

.review-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.review-section__heading-copy {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12rpx;
}

.review-section__heading-copy > view {
  min-width: 0;
}

.review-section__title,
.review-section__total {
  display: block;
}

.review-section__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.review-section__total {
  margin-top: 4rpx;
  color: var(--text-muted);
  font-family: var(--font-num);
  font-size: 22rpx;
}

.review-section__all {
  display: flex;
  min-height: 64rpx;
  align-items: center;
  gap: 4rpx;
  color: var(--primary-strong);
  font-size: 24rpx;
}

.review-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14rpx;
  margin-top: 24rpx;
}

.review-stat {
  display: flex;
  min-width: 0;
  min-height: 132rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14rpx 8rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.review-stat__count {
  margin-top: 4rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.review-stat__label {
  margin-top: 4rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-list {
  margin-top: 24rpx;
}

.review-state {
  display: flex;
  min-height: 200rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  text-align: center;
}

.review-state--empty {
  color: var(--text-muted);
}

.detail-cart-action {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  min-height: 126rpx;
  align-items: center;
  gap: 22rpx;
  padding: 18rpx 28rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid var(--border-soft);
  background: var(--surface);
  box-shadow: 0 -6rpx 24rpx var(--ink-shadow);
}

.detail-stepper {
  display: flex;
  min-width: 210rpx;
  align-items: center;
  justify-content: space-between;
}

.detail-stepper__button {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
}

.detail-stepper__button--disabled {
  opacity: 0.36;
}

.detail-stepper__count {
  min-width: 52rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.detail-cart-action__button {
  flex: 1;
  min-width: 0;
  height: 78rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  line-height: 78rpx;
  box-shadow: var(--cta-shadow);
}
</style>
