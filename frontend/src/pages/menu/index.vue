<template>
  <page-shell current-tab="menu" :scrollable="false">
    <view class="menu-page">
      <view class="menu-header">
        <text class="menu-header__title">今日菜单</text>
        <text class="menu-header__date">{{ date }}</text>
        <button class="menu-header__search">
          <line-icon name="search" size="40rpx" :stroke-width="2" />
        </button>
      </view>

      <view v-if="isMenuLoading" class="menu-state">
        <line-icon class="menu-state__icon" name="menu" size="72rpx" />
        <text class="menu-state__title">菜单加载中</text>
        <text class="menu-state__desc">正在从你们的小家同步今天的菜品</text>
      </view>

      <view v-else-if="isMenuError" class="menu-state">
        <line-icon class="menu-state__icon" name="info" size="72rpx" />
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
        <line-icon class="menu-state__icon" name="note" size="72rpx" />
        <text class="menu-state__title">暂时还没有菜单</text>
        <text class="menu-state__desc">等后端同步菜品后，这里会显示真实菜单</text>
        <button
          class="menu-state__action"
          :disabled="menuStore.isLoading"
          @tap="loadMenu"
        >
          刷新看看
        </button>
      </view>

      <view v-else class="menu-layout">
        <scroll-view
          :scroll-y="true"
          :enable-flex="true"
          class="sidebar"
        >
          <button
            v-for="category in categories"
            :key="category.id"
            class="sidebar-item"
            :class="{ 'sidebar-item--active': category.id === activeCategoryId }"
            @tap="selectCategory(category.id)"
          >
            {{ category.name }}
          </button>
        </scroll-view>

        <scroll-view
          :scroll-y="true"
          :scroll-with-animation="true"
          :enable-flex="true"
          class="menu-content"
          :scroll-into-view="activeSectionId"
        >
          <view
            v-for="category in categories"
            :key="category.id"
            :id="`menu-section-${category.id}`"
            class="category-section"
          >
            <text class="category-title">{{ category.name }}</text>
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
        </scroll-view>
      </view>
    </view>

    <template #floating>
      <view v-if="selectedDish" class="dish-detail-mask" @tap="closeDishDetail">
        <view class="dish-detail" @tap.stop>
          <button class="dish-detail__close" @tap="closeDishDetail" aria-label="关闭">
            <line-icon name="close" size="30rpx" />
          </button>
          <image class="dish-detail__hero" :src="selectedDish.imageUrl" mode="aspectFill" />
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
                  v-if="review.photoUrl"
                  class="dish-history__photo"
                  :src="review.photoUrl"
                  mode="aspectFill"
                />
                <view class="dish-history__body">
                  <view class="dish-history__meta">
                    <text v-if="review.rating" class="dish-history__rating">{{ ratingLabels[review.rating] }}</text>
                    <text>{{ formatReviewDate(review.updatedAt) }}</text>
                  </view>
                  <text v-if="review.note" class="dish-history__note">{{ review.note }}</text>
                  <text v-else class="dish-history__note dish-history__note--muted">这次只留下了照片或评分</text>
                </view>
                <line-icon v-if="review.photoUrl" class="dish-history__arrow" name="arrow-right" size="28rpx" />
              </view>
            </view>
            <view v-else class="dish-history-empty">
              <line-icon name="note" size="56rpx" />
              <text>还没有这道菜的记录</text>
            </view>
          </view>
        </view>
      </view>

      <view class="cart-zone">
        <view class="cart-bar">
          <button class="cart-icon" @tap="toggleCart">
            <line-icon class="cart-icon__glyph" name="cart" size="50rpx" />
            <text class="cart-count">{{ cartStore.totalCount }}</text>
          </button>
          <text class="cart-total">已选择 {{ cartStore.totalCount }} 道菜</text>
          <button
            class="btn-submit"
            :class="{ 'btn-submit--disabled': cartStore.totalCount <= 0 || orderStore.isSubmitting }"
            @tap="submitOrder"
          >
            提交订单
          </button>
        </view>

        <view v-if="isCartOpen" class="cart-panel">
          <view v-if="cartStore.cartItems.length > 0">
            <view class="panel-header">
              <text class="panel-header__title">已选菜品</text>
              <button class="clear-btn" @tap="confirmClearCart">清空</button>
            </view>
            <view class="cart-list">
              <view v-for="item in cartStore.cartItems" :key="item.id" class="cart-item">
                <image class="cart-item__thumb" :src="item.imageUrl" mode="aspectFill" />
                <view class="cart-item__info">
                  <text class="cart-item__name">{{ item.name }}</text>
                </view>
                <view class="cart-item__actions">
                  <button class="qty-btn" @tap="cartStore.changeQuantity(item.id, -1)">−</button>
                  <text class="qty-num">{{ item.quantity }}</text>
                  <button class="qty-btn" @tap="cartStore.changeQuantity(item.id, 1)">+</button>
                  <button class="del-btn" @tap="cartStore.removeDish(item.id)">✕</button>
                </view>
              </view>
            </view>
            <view class="panel-footer">
              <text class="panel-footer__label">共 {{ cartStore.totalCount }} 道菜</text>
              <text class="panel-footer__price">约 ¥{{ cartStore.estimatedTotalPrice }}</text>
            </view>
          </view>
          <view v-else class="empty-state">
            <line-icon class="empty-state__icon" name="cart" size="72rpx" />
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
import { computed, ref, watch } from 'vue'
import DishCard from '../../components/dish-card/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import { useCartStore } from '../../stores/cart'
import { useDishReviewStore } from '../../stores/dish-reviews'
import { useMenuStore } from '../../stores/menu'
import { useOrderStore } from '../../stores/orders'
import type { DishReview } from '../../types/dish-review'
import type { Dish } from '../../types/dish'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const cartStore = useCartStore()
const dishReviewStore = useDishReviewStore()
const menuStore = useMenuStore()
const orderStore = useOrderStore()
const categories = computed(() => menuStore.categories)
const date = computed(() => menuStore.date)
const activeCategoryId = ref(categories.value[0]?.id ?? '')
const isCartOpen = ref(false)
const selectedDish = ref<Dish | null>(null)
const ratingLabels = DISH_REVIEW_RATING_LABELS

const activeSectionId = computed(() => {
  return activeCategoryId.value ? `menu-section-${activeCategoryId.value}` : ''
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
  void loadMenu()
})

watch(categories, nextCategories => {
  if (nextCategories.some(category => category.id === activeCategoryId.value)) return
  activeCategoryId.value = nextCategories[0]?.id ?? ''
})

async function loadMenu () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await menuStore.loadMenu()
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
}

function toggleCart () {
  isCartOpen.value = !isCartOpen.value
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
    Taro.redirectTo({ url: '/pages/orders/index' })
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
  flex-shrink: 0;
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 8rpx 32rpx 0;
}

.menu-header__title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--text);
}

.menu-header__title::before {
  content: '🌸 ';
  font-size: 24rpx;
}

.menu-header__date {
  margin-left: auto;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.menu-header__search {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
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
  border: 4rpx solid var(--primary);
  border-radius: 18rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.14);
}

.menu-state__action[disabled] {
  border-color: var(--gray);
  color: var(--text-muted);
  box-shadow: none;
}

.sidebar {
  width: 160rpx;
  height: 100%;
  flex-shrink: 0;
  padding: 16rpx 0;
  background: var(--surface);
  border-right: 2rpx solid var(--border);
}

.sidebar-item {
  width: 100%;
  padding: 20rpx 12rpx;
  border-right: 6rpx solid transparent;
  color: var(--text-secondary);
  text-align: center;
  font-size: 24rpx;
  font-family: var(--font-body);
}

.sidebar-item--active {
  border-right-color: var(--primary);
  color: var(--primary);
  font-weight: 600;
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
  display: block;
  padding: 12rpx 0 12rpx;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--text);
}

.dish-detail-mask {
  position: fixed;
  inset: 0;
  z-index: 220;
  display: flex;
  align-items: flex-end;
  padding: 32rpx;
  background: rgba(74, 46, 58, 0.22);
}

.dish-detail {
  position: relative;
  width: 100%;
  max-height: 82vh;
  overflow: hidden;
  border-radius: 24rpx 48rpx 24rpx 48rpx;
  background: var(--card);
  box-shadow: var(--shadow-lg);
}

.dish-detail__close {
  position: absolute;
  top: 18rpx;
  right: 18rpx;
  z-index: 3;
  display: flex;
  width: 56rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border: 3rpx solid rgba(255, 255, 255, 0.82);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-secondary);
  box-shadow: 0 8rpx 18rpx rgba(80, 45, 58, 0.12);
}

.dish-detail__hero {
  display: block;
  width: 100%;
  height: 300rpx;
  background: var(--gray-bg);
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
  padding: 5rpx 16rpx;
  border: 3rpx solid var(--border);
  border-radius: 6rpx 24rpx 24rpx 6rpx;
  background: var(--green-bg);
  color: var(--text);
  font-size: 20rpx;
}

.dish-history__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 30rpx;
  padding-top: 24rpx;
  border-top: 3rpx solid var(--border);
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
  border: 4rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background: var(--gray-bg);
}

.dish-history__item--photo {
  background: var(--card);
}

.dish-history__photo {
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  border-radius: 10rpx 26rpx 26rpx 10rpx;
  background: var(--surface);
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
  padding: 5rpx 14rpx;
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
  color: var(--text-muted);
  font-size: 24rpx;
  text-align: center;
}

.cart-zone {
  position: fixed;
  right: 0;
  bottom: calc(var(--tab-height) + env(safe-area-inset-bottom));
  left: 0;
  z-index: 100;
  height: var(--cart-height);
  background: var(--surface);
  border-top: 2rpx solid var(--border);
}

.cart-bar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
  padding: 0 32rpx;
}

.cart-icon {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 92rpx;
  min-height: 64rpx;
  justify-content: flex-start;
  color: var(--text-secondary);
  overflow: visible;
}

.cart-icon__glyph {
  color: var(--text-secondary);
  overflow: visible;
}

.cart-count {
  width: 36rpx;
  height: 36rpx;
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
  padding: 16rpx 32rpx;
  border: 5rpx solid var(--primary);
  border-radius: 20rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.15);
}

.btn-submit--disabled {
  border-color: var(--gray);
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
  background: var(--card);
  border-radius: 32rpx 32rpx 0 0;
  box-shadow: var(--shadow-lg);
}

.cart-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 32rpx 32rpx 0 0;
  pointer-events: none;
}

.panel-header,
.cart-list,
.panel-footer,
.empty-state {
  position: relative;
  z-index: 1;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 28rpx 32rpx 20rpx;
  border-bottom: 3rpx solid var(--border);
}

.panel-header__title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--text);
}

.clear-btn {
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
  border-bottom: 3rpx solid var(--border);
}

.cart-item:last-child {
  border-bottom: none;
}

.cart-item__thumb {
  width: 80rpx;
  height: 80rpx;
  border-radius: 16rpx;
  background: var(--gray-bg);
  flex-shrink: 0;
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
  gap: 6rpx;
  flex-shrink: 0;
}

.qty-btn {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border: 4rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 30rpx;
  line-height: 1;
}

.qty-num {
  width: 34rpx;
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 600;
  line-height: 52rpx;
  text-align: center;
}

.del-btn {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  border: 4rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--gray-bg);
  color: var(--gray);
  font-size: 24rpx;
  line-height: 1;
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 32rpx 28rpx;
  border-top: 3rpx solid var(--border);
  background: var(--gray-bg);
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
