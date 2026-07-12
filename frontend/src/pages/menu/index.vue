<template>
  <page-shell current-tab="menu" :scrollable="false">
    <view class="menu-page">
      <view class="menu-header">
        <view class="menu-header-search">
          <line-icon class="menu-header-search__icon" name="search" size="38rpx" />
          <input
            v-model="searchKeyword"
            class="menu-header-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜菜"
          />
        </view>
      </view>

      <view v-if="isMenuLoading" class="menu-state">
        <line-icon class="menu-state__icon" name="menu" size="100rpx" />
        <text class="menu-state__title">菜单加载中</text>
        <text class="menu-state__desc">正在从你们的小家同步今天的菜品</text>
      </view>

      <view v-else-if="isMenuError" class="menu-state">
        <line-icon class="menu-state__icon" name="info" size="100rpx" />
        <text class="menu-state__title">菜单加载失败</text>
        <text class="menu-state__desc">{{ menuErrorMessage }}</text>
        <button
          class="menu-state__action"
          :disabled="menuStore.isLoading"
          @tap="loadMenu"
        >
          重新加载
        </button>
      </view>

      <view v-else-if="isMenuEmpty" class="menu-state">
        <line-icon class="menu-state__icon" name="note" size="100rpx" />
        <text class="menu-state__title">菜单还是空的</text>
        <text class="menu-state__desc">请先在 Web 管理端创建分类和菜品，刷新后这里会显示可点菜单</text>
        <button
          class="menu-state__action"
          :disabled="menuStore.isLoading"
          @tap="loadMenu"
        >
          刷新看看
        </button>
      </view>

      <view v-else class="menu-layout">
        <view class="sidebar">
          <scroll-view
            :scroll-y="true"
            :enable-flex="true"
            :scroll-with-animation="true"
            :scroll-into-view="activeSidebarItemId"
            class="sidebar-list"
          >
            <button
              v-for="category in visibleCategories"
              :key="category.id"
              :id="`sidebar-category-${category.id}`"
              class="sidebar-item"
              :class="{ 'sidebar-item--active': category.id === activeCategoryId }"
              @tap="selectCategory(category.id)"
            >
              {{ category.name }}
            </button>
          </scroll-view>
        </view>

        <scroll-view
          :scroll-y="true"
          :scroll-with-animation="true"
          :enable-flex="true"
          class="menu-content"
          :scroll-into-view="contentScrollTargetId"
          @scroll="syncCategoryFromContentScroll"
        >
          <view
            v-for="category in visibleCategories"
            :key="category.id"
            :id="`menu-section-${category.id}`"
            class="category-section"
          >
            <view class="category-title">
              <line-icon :name="getCategoryTitleIconName(category.name)" size="30rpx" />
              <text>{{ category.name }}</text>
            </view>
            <dish-card
              v-for="dish in category.dishes"
              :key="dish.id"
              :dish="dish"
              :count="countMap[dish.id] ?? 0"
              @open="openDishDetail"
              @add="addDish"
              @increase="increaseDish"
              @decrease="decreaseDish"
            />
          </view>
          <view v-if="visibleCategories.length === 0" class="menu-search-empty">
            <line-icon name="search" size="72rpx" />
            <text class="menu-search-empty__title">没有找到这道菜</text>
            <text class="menu-search-empty__desc">换个关键词试试看</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <template #floating>
      <view v-if="selectedDish" class="dish-detail-mask" @tap="closeDishDetail">
        <view class="dish-detail" @tap.stop>
          <view class="dish-detail__close" @tap.stop="closeDishDetail" aria-label="关闭">
            <line-icon name="close" size="54rpx" />
          </view>
          <image
            v-if="selectedDish.imageUrl"
            class="dish-detail__hero"
            :src="selectedDish.imageUrl"
            mode="aspectFill"
          />
          <view v-else class="dish-detail__hero dish-detail__hero--empty">
            <line-icon name="note" size="80rpx" />
          </view>
          <view class="dish-detail__content">
            <text class="dish-detail__name">{{ selectedDish.name }}</text>
            <text class="dish-detail__desc">{{ selectedDish.description }}</text>
            <view class="dish-detail__tags">
              <text v-for="tag in selectedDish.tags" :key="tag" class="dish-detail__tag">{{ tag }}</text>
            </view>

            <view class="dish-history__head">
              <text class="dish-history__title">历史记录</text>
              <text class="dish-history__count">{{ selectedDishReviews.length }} 条</text>
            </view>

            <view v-if="selectedDishReviews.length > 0" class="dish-history">
              <view
                v-for="review in selectedDishReviews"
                :key="review.id"
                class="dish-history__item"
                :class="{ 'dish-history__item--photo': Boolean(review.photoUrl) }"
                @tap="previewDishReview(review)"
              >
                <image
                  v-if="shouldShowDishReviewPhoto(review)"
                  :key="getDishReviewPhotoKey(review)"
                  class="dish-history__photo"
                  :src="getDishReviewPhotoSrc(review)"
                  mode="aspectFill"
                  @error="markImageFailed(getDishReviewPhotoKey(review))"
                />
                <view v-else-if="review.photoUrl" class="dish-history__photo dish-history__photo--empty">
                  <line-icon name="note" size="48rpx" />
                </view>
                <view class="dish-history__body">
                  <view class="dish-history__meta">
                    <text v-if="review.rating" class="dish-history__rating">{{ ratingLabels[review.rating] }}</text>
                    <text>{{ formatReviewDate(review.updatedAt) }}</text>
                  </view>
                  <text v-if="review.note" class="dish-history__note">{{ review.note }}</text>
                  <text v-else class="dish-history__note dish-history__note--muted">这次只留下了照片或评分</text>
                </view>
                <line-icon v-if="review.photoUrl" class="dish-history__arrow" name="arrow-right" size="36rpx" />
              </view>
            </view>
            <view v-else class="dish-history-empty">
              <line-icon name="note" size="72rpx" />
              <text>还没有这道菜的记录</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="isCartOpen" class="cart-dismiss-layer" @tap.stop="closeCart" />

      <view class="cart-zone">
        <view class="cart-bar">
          <view class="cart-icon" @tap.stop="toggleCart">
            <line-icon class="cart-icon__glyph" name="cart" size="62rpx" />
            <text class="cart-count">{{ cartStore.totalCount }}</text>
          </view>
          <text class="cart-total">已选择 {{ cartStore.totalCount }} 道菜</text>
          <button
            class="btn-submit"
            :class="{ 'btn-submit--disabled': cartStore.totalCount <= 0 || orderStore.isSubmitting }"
            @tap="submitOrder"
          >
            提交订单
          </button>
        </view>

        <view v-if="isCartOpen" class="cart-panel journal-card">
          <view class="washi-strip" />
          <view v-if="cartStore.cartItems.length > 0">
            <view class="panel-header">
              <text class="panel-header__title">已选菜品</text>
              <button class="clear-btn" @tap="confirmClearCart">清空</button>
            </view>
            <view class="cart-list">
              <view v-for="item in cartStore.cartItems" :key="item.id" class="cart-item">
                <image
                  v-if="item.imageUrl"
                  class="cart-item__thumb"
                  :src="item.imageUrl"
                  mode="aspectFill"
                />
                <view v-else class="cart-item__thumb cart-item__thumb--empty">
                  <line-icon name="note" size="42rpx" />
                </view>
                <view class="cart-item__info">
                  <text class="cart-item__name">{{ item.name }}</text>
                </view>
                <view class="cart-item__actions">
                  <view class="qty-btn" @tap.stop="cartStore.changeQuantity(item.id, -1)">
                    <line-icon name="quantity-minus-deco" size="54rpx" />
                  </view>
                  <text class="qty-num">{{ item.quantity }}</text>
                  <view class="qty-btn" @tap.stop="cartStore.changeQuantity(item.id, 1)">
                    <line-icon name="quantity-add-deco" size="54rpx" />
                  </view>
                </view>
              </view>
            </view>
            <view class="panel-footer">
              <text class="panel-footer__label">共 {{ cartStore.totalCount }} 道菜</text>
              <text class="panel-footer__price">约 ¥{{ cartStore.estimatedTotalPrice }}</text>
            </view>
          </view>
          <view v-else class="empty-state">
            <line-icon class="empty-state__icon" name="cart" size="96rpx" />
            <text class="empty-state__title">购物车空空如也</text>
            <text class="empty-state__desc">快去选几道菜吧</text>
          </view>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, nextTick, ref, watch } from 'vue'
import DishCard from '../../components/dish-card/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import { ORDERS_ROUTE } from '../../constants/navigation'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { useCartStore } from '../../stores/cart'
import { useDishReviewStore } from '../../stores/dish-reviews'
import { useMenuStore } from '../../stores/menu'
import { useOrderStore } from '../../stores/orders'
import type { DishReview } from '../../types/dish-review'
import type { Dish, DishCategory } from '../../types/dish'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'

const cartStore = useCartStore()
const dishReviewStore = useDishReviewStore()
const menuStore = useMenuStore()
const orderStore = useOrderStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const categories = computed(() => menuStore.categories)
const activeCategoryId = ref(categories.value[0]?.id ?? '')
const contentScrollTargetId = ref('')
const rpxRatio = ref(0.5)
const isCartOpen = ref(false)
const selectedDish = ref<Dish | null>(null)
const searchKeyword = ref('')
const ratingLabels = DISH_REVIEW_RATING_LABELS

const activeSidebarItemId = computed(() => {
  return activeCategoryId.value ? `sidebar-category-${activeCategoryId.value}` : ''
})

const normalizedSearchKeyword = computed(() => searchKeyword.value.trim().toLocaleLowerCase())

const visibleCategories = computed<DishCategory[]>(() => {
  const keyword = normalizedSearchKeyword.value
  if (!keyword) return categories.value

  return categories.value.reduce<DishCategory[]>((result, category) => {
    const isCategoryMatched = category.name.toLocaleLowerCase().includes(keyword)
    const dishes = isCategoryMatched
      ? category.dishes
      : category.dishes.filter(dish => isDishMatched(dish, keyword))

    if (dishes.length === 0) return result

    result.push({
      ...category,
      dishes
    })

    return result
  }, [])
})

const dishMap = computed(() => {
  return categories.value.flatMap(category => category.dishes).reduce<Record<string, Dish>>((map, dish) => {
    map[dish.id] = dish
    return map
  }, {})
})

const countMap = computed(() => cartStore.countMap)
const isMenuLoading = computed(() => menuStore.isLoading && categories.value.length === 0)
const isMenuError = computed(() => Boolean(menuStore.lastError))
const isMenuEmpty = computed(() => !menuStore.isLoading && !menuStore.lastError && categories.value.length === 0)
const menuErrorMessage = computed(() => menuStore.lastError ?? '请稍后再试')
const selectedDishReviews = computed(() => {
  if (!selectedDish.value) return []
  return dishReviewStore.getReviewsForDish(selectedDish.value.id)
})

useDidShow(() => {
  updateRpxRatio()
  void loadMenu()
})

watch(visibleCategories, nextCategories => {
  if (nextCategories.some(category => category.id === activeCategoryId.value)) return
  activeCategoryId.value = nextCategories[0]?.id ?? ''
  contentScrollTargetId.value = ''
})

async function loadMenu () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    const loadedCategories = await menuStore.loadMenu()
    cartStore.removeUnavailableDishes(getAvailableDishIds(loadedCategories))
  } catch {
    return
  }
}

function addDish (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return
  cartStore.addDish(dish)
}

function increaseDish (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return
  cartStore.addDish(dish)
}

function decreaseDish (dishId: string) {
  cartStore.changeQuantity(dishId, -1)
}

function getAvailableDishIds (nextCategories = categories.value) {
  return nextCategories.flatMap(category => {
    return category.dishes.map(dish => dish.id)
  })
}

function isDishMatched (dish: Dish, keyword: string) {
  return [
    dish.name,
    dish.description,
    ...dish.tags
  ].some(value => value.toLocaleLowerCase().includes(keyword))
}

function getCategoryTitleIconName (categoryName: string): IconName {
  return categoryName.trim() === '今日推荐' ? 'star' : 'dish-flower'
}

function openDishDetail (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return
  selectedDish.value = dish
  void loadDishReviewsForDish(dish.id)
}

function closeDishDetail () {
  selectedDish.value = null
}

async function loadDishReviewsForDish (dishId: string) {
  try {
    await dishReviewStore.loadReviewsForDish(dishId)
  } catch {
    Taro.showToast({
      title: '历史记录加载失败',
      icon: 'none'
    })
  }
}

function selectCategory (categoryId: string) {
  activeCategoryId.value = categoryId
  scrollContentToCategory(categoryId)
}

interface ScrollEvent {
  detail?: {
    scrollTop?: number
  }
}

function syncCategoryFromContentScroll (event: ScrollEvent) {
  const scrollTop = event.detail?.scrollTop
  if (typeof scrollTop !== 'number') return

  const categoryId = getCategoryIdForScrollTop(scrollTop)
  if (!categoryId || categoryId === activeCategoryId.value) return

  activeCategoryId.value = categoryId
}

function scrollContentToCategory (categoryId: string) {
  const nextTargetId = `menu-section-${categoryId}`

  if (contentScrollTargetId.value !== nextTargetId) {
    contentScrollTargetId.value = nextTargetId
    return
  }

  contentScrollTargetId.value = ''
  void nextTick(() => {
    contentScrollTargetId.value = nextTargetId
  })
}

function getCategoryIdForScrollTop (scrollTop: number) {
  const offsets = getCategoryScrollOffsets()
  if (offsets.length === 0) return ''

  const triggerTop = scrollTop + toPx(80)
  let activeId = offsets[0].categoryId

  for (const offset of offsets) {
    if (triggerTop < offset.top) break
    activeId = offset.categoryId
  }

  return activeId
}

function getCategoryScrollOffsets () {
  let nextTop = toPx(16)

  return visibleCategories.value.map(category => {
    const offset = {
      categoryId: category.id,
      top: nextTop
    }

    nextTop += getCategorySectionHeight(category.dishes.length)
    return offset
  })
}

function getCategorySectionHeight (dishCount: number) {
  return toPx(66 + dishCount * 220 + 8)
}

function toPx (rpx: number) {
  try {
    return rpx * rpxRatio.value
  } catch {
    return rpx / 2
  }
}

function updateRpxRatio () {
  try {
    rpxRatio.value = Taro.getSystemInfoSync().windowWidth / 750
  } catch {
    rpxRatio.value = 0.5
  }
}

function toggleCart () {
  isCartOpen.value = !isCartOpen.value
}

function closeCart () {
  isCartOpen.value = false
}

function confirmClearCart () {
  Taro.showModal({
    title: '清空购物车',
    content: '确定清空已选菜品吗？',
    confirmText: '清空',
    confirmColor: '#f07fa8',
    cancelText: '再想想'
  }).then(({ confirm }) => {
    if (!confirm) return
    cartStore.clearCart()
    isCartOpen.value = false
  })
}

async function submitOrder () {
  if (cartStore.totalCount <= 0 || orderStore.isSubmitting) {
    Taro.showToast({
      title: '先选几道菜吧',
      icon: 'none'
    })
    return
  }

  try {
    const order = await orderStore.submitOrder([...cartStore.cartItems])
    if (!order) return

    cartStore.clearCart()
    isCartOpen.value = false
    Taro.showToast({
      title: '订单已提交',
      icon: 'success'
    })
    Taro.redirectTo({ url: ORDERS_ROUTE })
  } catch {
    Taro.showToast({
      title: '提交失败',
      icon: 'none'
    })
  }
}

function formatReviewDate (value: string) {
  const date = new Date(value)
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}月${day}日 ${hour}:${minute}`
}

function getDishReviewPhotoKey (review: DishReview) {
  return getImageCacheKey('dish-review', review.id, review.photoUrl, review.updatedAt)
}

function getDishReviewPhotoSrc (review: DishReview) {
  return getDisplayImageUrl(review.photoUrl, review.updatedAt || review.id)
}

function shouldShowDishReviewPhoto (review: DishReview) {
  return Boolean(review.photoUrl) && !hasImageFailed(getDishReviewPhotoKey(review))
}

function previewDishReview (review: DishReview) {
  if (!review.photoUrl) {
    Taro.showToast({
      title: '这条记录没有照片',
      icon: 'none'
    })
    return
  }

  const urls = selectedDishReviews.value
    .map(item => item.photoUrl)
    .filter((photoUrl): photoUrl is string => Boolean(photoUrl))

  Taro.previewImage({
    current: review.photoUrl,
    urls
  })
}
</script>

<style lang="scss">
.menu-header {
  display: flex;
  height: 88rpx;
  flex-shrink: 0;
  align-items: center;
  padding: 10rpx 32rpx 0;
}

.menu-header-search {
  display: flex;
  width: 500rpx;
  max-width: 100%;
  height: 64rpx;
  align-items: center;
  gap: 10rpx;
  padding: 0 18rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 12rpx 28rpx 28rpx 12rpx;
  background: var(--card);
  box-shadow: 2rpx 2rpx 0 var(--sakura-shadow);
}

.menu-header-search__icon {
  flex-shrink: 0;
  color: var(--text-secondary);
}

.menu-header-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  color: var(--text);
  font-size: 24rpx;
  font-family: var(--font-body);
}

.menu-page {
  display: flex;
  flex-direction: column;
  height: calc(100% - var(--cart-height));
  min-height: 0;
  overflow: hidden;
}

.menu-layout {
  display: flex;
  flex: 1;
  min-height: 0;
  margin-top: 8rpx;
  overflow: hidden;
}

.menu-state {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48rpx 56rpx 120rpx;
  text-align: center;
}

.menu-state__icon {
  color: var(--text-muted);
}

.menu-state__title,
.menu-state__desc {
  display: block;
}

.menu-state__title {
  margin-top: 18rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.menu-state__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.menu-state__action {
  margin-top: 28rpx;
  padding: 14rpx 30rpx;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 3rpx 3rpx 0 rgba(240, 150, 180, 0.12);
}

.menu-state__action[disabled] {
  border-color: var(--gray);
  color: var(--text-muted);
  box-shadow: none;
}

.sidebar {
  display: flex;
  width: 166rpx;
  height: 100%;
  min-height: 0;
  flex-shrink: 0;
  flex-direction: column;
  padding: 16rpx 10rpx 18rpx 12rpx;
  background: rgba(254, 250, 247, 0.88);
  border-right: 2rpx solid var(--border);
}

.sidebar-list {
  flex: 1;
  min-height: 0;
}

.sidebar-item {
  width: 100%;
  min-height: 76rpx;
  padding: 16rpx 10rpx;
  margin-bottom: 10rpx;
  border: 2rpx solid transparent;
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  color: var(--text-secondary);
  text-align: center;
  font-size: 24rpx;
  font-family: var(--font-body);
  line-height: 1.25;
}

.sidebar-item--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
  box-shadow: 2rpx 2rpx 0 var(--sakura-shadow);
}

.menu-content {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 16rpx 24rpx 32rpx;
  overflow: hidden;
}

.category-section {
  margin-bottom: 8rpx;
}

.category-title {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 14rpx 0 14rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text);
}

.menu-search-empty {
  display: flex;
  min-height: 360rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 48rpx 24rpx;
  color: var(--text-muted);
  text-align: center;
}

.menu-search-empty__title,
.menu-search-empty__desc {
  display: block;
}

.menu-search-empty__title {
  color: var(--text-secondary);
  font-size: 28rpx;
  font-weight: 700;
}

.menu-search-empty__desc {
  font-size: 22rpx;
}

.dish-detail-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  display: flex;
  align-items: flex-end;
  padding: 32rpx;
  background: rgba(74, 46, 58, 0.20);
}

.dish-detail {
  position: relative;
  width: 100%;
  max-height: 82vh;
  overflow: hidden;
  background: var(--card);
  border-radius: 20rpx 40rpx 20rpx 40rpx;
  box-shadow: var(--shadow-lg);
  border: 2rpx solid var(--border);
}

// 角落花瓣
.dish-detail::after {
  content: '';
  position: absolute;
  right: 16rpx;
  bottom: 14rpx;
  width: 60rpx;
  height: 44rpx;
  border-radius: 48% 52% 44% 56%;
  background:
    radial-gradient(circle at 30% 44%, rgba(247, 168, 189, 0.34) 0 9rpx, transparent 10rpx),
    radial-gradient(circle at 58% 32%, rgba(255, 226, 232, 0.60) 0 10rpx, transparent 11rpx);
  opacity: 0.54;
  pointer-events: none;
}

.dish-detail__close {
  position: absolute;
  top: 8rpx;
  right: 8rpx;
  z-index: 3;
  display: flex;
  width: 82rpx;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  line-height: 1;
}

.dish-detail__hero {
  display: block;
  width: 100%;
  height: 300rpx;
  background: var(--gray-bg);
}

.dish-detail__hero--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.dish-detail__content {
  max-height: calc(82vh - 300rpx);
  overflow-y: auto;
  padding: 28rpx 32rpx 32rpx;
}

.dish-detail__name,
.dish-detail__desc {
  display: block;
}

.dish-detail__name {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 700;
}

.dish-detail__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.dish-detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 18rpx;
}

.dish-detail__tag {
  padding: 4rpx 16rpx;
  border: 2rpx solid var(--border);
  border-radius: 4rpx 22rpx 22rpx 4rpx;
  background: rgba(237, 248, 240, 0.80);
  color: var(--text);
  font-size: 20rpx;
}

.dish-history__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 30rpx;
  padding-top: 24rpx;
  border-top: 2rpx solid var(--border);
}

.dish-history__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.dish-history__count {
  color: var(--text-muted);
  font-size: 22rpx;
}

.dish-history {
  margin-top: 18rpx;
}

.dish-history__item {
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
  padding: 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 28rpx 28rpx 10rpx;
  background: var(--gray-bg);
}

.dish-history__item--photo {
  background: var(--card);
}

.dish-history__photo {
  width: 120rpx;
  height: 120rpx;
  flex-shrink: 0;
  border-radius: 8rpx 24rpx 24rpx 8rpx;
  background: var(--paper-warm);
}

.dish-history__photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.dish-history__body {
  flex: 1;
  min-width: 0;
}

.dish-history__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.dish-history__rating {
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.dish-history__note {
  display: block;
  margin-top: 12rpx;
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.45;
}

.dish-history__note--muted {
  color: var(--text-muted);
}

.dish-history__arrow {
  flex-shrink: 0;
  color: var(--text-muted);
}

.dish-history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  margin-top: 18rpx;
  padding: 52rpx 24rpx;
  border: 2rpx dashed var(--border);
  border-radius: 14rpx 32rpx 32rpx 14rpx;
  background: var(--paper-warm);
  color: var(--text-muted);
  font-size: 24rpx;
  text-align: center;
}

// ── Cart zone ──
.cart-dismiss-layer {
  position: fixed;
  inset: 0 0 calc(var(--tab-height) + env(safe-area-inset-bottom) + var(--cart-height)) 0;
  z-index: 99;
  background: transparent;
}

.cart-zone {
  position: fixed;
  right: 0;
  bottom: calc(var(--tab-height) + env(safe-area-inset-bottom));
  left: 0;
  z-index: 100;
  height: var(--cart-height);
  background: var(--card);
  border-top: 2rpx solid var(--border);
  box-shadow: 0 -6rpx 20rpx rgba(118, 63, 82, 0.06);
}

.cart-bar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 18rpx;
  height: 100%;
  padding: 0 32rpx;
}

.cart-icon {
  position: relative;
  display: flex;
  align-items: center;
  width: 80rpx;
  height: 78rpx;
  justify-content: center;
  color: var(--text-secondary);
  overflow: visible;
}

// 购物车图标去除了遮罩背景，用纯色wreath代替
.cart-icon__glyph {
  position: relative;
  z-index: 1;
  color: var(--text-secondary);
  overflow: visible;
}

.cart-count {
  position: absolute;
  top: 0rpx;
  right: -4rpx;
  z-index: 2;
  width: 38rpx;
  height: 38rpx;
  border: 2rpx solid var(--card);
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  font-size: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-total {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text);
}

.btn-submit {
  margin-left: auto;
  margin-right: 0;
  flex-shrink: 0;
  padding: 16rpx 32rpx;
  border: 2rpx solid var(--primary);
  border-radius: 14rpx 26rpx 26rpx 14rpx;
  background: var(--primary);
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 3rpx 3rpx 0 var(--sakura-shadow);
}

.btn-submit--disabled {
  border-color: var(--gray);
  background: var(--gray-bg);
  color: var(--text-muted);
  box-shadow: none;
}

.cart-panel {
  position: absolute;
  right: 0;
  bottom: 100%;
  left: 0;
  max-height: 760rpx;
  overflow-y: auto;
  border-radius: 24rpx 24rpx 0 0;
}

.panel-header,
.cart-list,
.panel-footer,
.empty-state {
  position: relative;
  z-index: 2;
}

.panel-header {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  padding: 28rpx 32rpx 20rpx;
  border-bottom: 2rpx solid var(--border);
}

.panel-header__title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text);
}

.clear-btn {
  margin-left: auto;
  margin-right: 0;
  flex-shrink: 0;
  font-size: 22rpx;
  color: var(--text-muted);
}

.cart-list {
  padding: 8rpx 32rpx;
}

.cart-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.cart-item:last-child {
  border-bottom: none;
}

.cart-item__thumb {
  width: 88rpx;
  height: 88rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 22rpx 22rpx 8rpx;
  background: var(--paper-warm);
  flex-shrink: 0;
}

.cart-item__thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.cart-item__info {
  flex: 1;
  min-width: 0;
}

.cart-item__name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text);
}

.cart-item__actions {
  display: flex;
  align-items: center;
  gap: 4rpx;
  flex-shrink: 0;
}

.qty-btn {
  display: flex;
  width: 54rpx;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.qty-num {
  width: 38rpx;
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 54rpx;
  text-align: center;
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 32rpx 28rpx;
  border-top: 2rpx solid var(--border);
  background: var(--paper-warm);
}

.panel-footer__label {
  font-size: 24rpx;
  color: var(--text-secondary);
}

.panel-footer__price {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--primary);
}

.empty-state {
  padding: 80rpx 32rpx;
  text-align: center;
}

.empty-state__icon,
.empty-state__title,
.empty-state__desc {
  display: block;
}

.empty-state__icon {
  margin: 0 auto;
  color: var(--text-muted);
}

.empty-state__title {
  margin-top: 12rpx;
  font-size: 26rpx;
  color: var(--text-muted);
}

.empty-state__desc {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--text-muted);
}
</style>
