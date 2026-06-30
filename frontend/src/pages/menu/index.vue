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

      <view class="menu-layout" :style="menuScrollStyle">
        <scroll-view
          :scroll-y="true"
          :enable-flex="true"
          class="sidebar"
          :style="menuScrollStyle"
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
          :style="menuScrollStyle"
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
              @add="addDish"
              @increase="increaseDish"
              @decrease="decreaseDish"
            />
          </view>
        </scroll-view>
      </view>
    </view>

    <template #floating>
      <view class="cart-zone">
        <view class="cart-bar">
          <button class="cart-icon" @tap="toggleCart">
            <line-icon class="cart-icon__glyph" name="cart" size="50rpx" />
            <text class="cart-count">{{ cartStore.totalCount }}</text>
          </button>
          <text class="cart-total">已选择 {{ cartStore.totalCount }} 道菜</text>
          <button
            class="btn-submit"
            :class="{ 'btn-submit--disabled': cartStore.totalCount <= 0 }"
            @tap="submitOrder"
          >
            提交订单
          </button>
        </view>

        <view v-if="isCartOpen" class="cart-panel">
          <view v-if="cartStore.cartItems.length > 0">
            <view class="panel-header">
              <text class="panel-header__title">已选菜品</text>
              <button class="clear-btn" @tap="cartStore.clearCart()">清空</button>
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
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import DishCard from '../../components/dish-card/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { menuCategories, menuDate } from '../../mock/menu'
import { useCartStore } from '../../stores/cart'
import { useOrderStore } from '../../stores/orders'

const cartStore = useCartStore()
const orderStore = useOrderStore()
const categories = menuCategories
const date = menuDate
const activeCategoryId = ref(categories[0]?.id ?? '')
const isCartOpen = ref(false)
const menuScrollHeight = 'calc(100vh - 80rpx - 112rpx - 112rpx - env(safe-area-inset-bottom))'
const menuScrollStyle = `height: ${menuScrollHeight};`

const activeSectionId = computed(() => {
  return activeCategoryId.value ? `menu-section-${activeCategoryId.value}` : ''
})

const dishMap = computed(() => {
  return categories.flatMap(category => category.dishes).reduce<Record<string, (typeof categories)[number]['dishes'][number]>>((map, dish) => {
    map[dish.id] = dish
    return map
  }, {})
})

const countMap = computed(() => cartStore.countMap)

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

function selectCategory (categoryId: string) {
  activeCategoryId.value = categoryId
}

function toggleCart () {
  isCartOpen.value = !isCartOpen.value
}

function submitOrder () {
  if (cartStore.totalCount <= 0) {
    Taro.showToast({
      title: '先选几道菜吧',
      icon: 'none'
    })
    return
  }

  orderStore.submitOrder([...cartStore.cartItems])
  cartStore.clearCart()
  isCartOpen.value = false
  Taro.showToast({
    title: '订单已提交',
    icon: 'success'
  })
  Taro.redirectTo({ url: '/pages/orders/index' })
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
  height: calc(100vh - var(--tab-height) - var(--cart-height) - env(safe-area-inset-bottom));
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
