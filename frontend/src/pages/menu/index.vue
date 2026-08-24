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

      <view v-if="isGuestMode" class="guest-banner">
        <view class="guest-banner__badge">示例</view>
        <view class="guest-banner__text">
          <text class="guest-banner__title">这是示例菜单</text>
          <text class="guest-banner__desc">登录后展示你们小家的真实菜单</text>
        </view>
        <button class="guest-banner__action" @tap="handleGuestLogin">去登录</button>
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
          @tap="refreshMenu"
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
          @tap="refreshMenu"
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
                  v-if="getCartImageSrc(item.imageUrl, item.id)"
                  class="cart-item__thumb"
                  :src="getCartImageSrc(item.imageUrl, item.id)"
                  mode="aspectFill"
                  :lazy-load="true"
                  @error="markCartImageFailed(item.imageUrl, item.id)"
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
import { useVariantImage } from '../../hooks/use-variant-image'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import { buildDishDetailRoute, MENU_ROUTE, ORDERS_ROUTE } from '../../constants/navigation'
import { SAMPLE_MENU_CATEGORIES } from '../../constants/sample-menu'
import { useAuthStore } from '../../stores/auth'
import { useCartStore } from '../../stores/cart'
import { useMenuStore } from '../../stores/menu'
import { useOrderStore } from '../../stores/orders'
import { usePageSessionStore } from '../../stores/page-session'
import { useThemeStore } from '../../stores/theme'
import type { Dish, DishCategory } from '../../types/dish'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { requireLogin } from '../../utils/require-login'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { switchPrimaryTab, syncCustomTabBar } from '../../utils/navigation'

const cartStore = useCartStore()
const authStore = useAuthStore()
const menuStore = useMenuStore()
const orderStore = useOrderStore()
const themeStore = useThemeStore()
const { getSrc: getCartImageSrc, markFailed: markCartImageFailed } = useVariantImage('thumbnail')
const pageSessionStore = usePageSessionStore()
const restoredPageState = pageSessionStore.get(MENU_ROUTE)
// 游客态用本地示例菜单驱动渲染,不发起任何鉴权请求
const isGuestMode = computed(() => !authStore.isAuthenticated)
const categories = computed(() => isGuestMode.value ? SAMPLE_MENU_CATEGORIES : menuStore.categories)
const activeCategoryId = ref(restoredPageState.activeSection ?? categories.value[0]?.id ?? '')
const contentScrollTargetId = ref('')
const rpxRatio = ref(0.5)
const isCartOpen = ref(false)
const searchKeyword = ref(restoredPageState.search ?? '')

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

useDidShow(() => {
  syncCustomTabBar('menu')
  updateRpxRatio()
  void loadMenu()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
  }
})

watch(visibleCategories, nextCategories => {
  if (nextCategories.some(category => category.id === activeCategoryId.value)) return
  activeCategoryId.value = nextCategories[0]?.id ?? ''
  contentScrollTargetId.value = ''
})

watch([searchKeyword, activeCategoryId], ([search, activeSection]) => {
  pageSessionStore.patch(MENU_ROUTE, { search, activeSection })
})

async function loadMenu (force = false) {
  const allowed = await ensureMainPageAccess({ allowGuest: true })
  if (!allowed) return

  // 游客态:示例菜单已在 computed 中就绪,不请求真实数据
  if (isGuestMode.value) return

  try {
    const loadedCategories = await menuStore.loadMenu({ force })
    cartStore.removeUnavailableDishes(getAvailableDishIds(loadedCategories))
  } catch {
    return
  }
}

function handleGuestLogin () {
  void requireLogin('开始使用')
}

function refreshMenu () {
  void loadMenu(true)
}

async function addDish (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return

  const wasGuest = isGuestMode.value
  if (wasGuest && !(await requireLogin('点单'))) return
  // 游客登录成功后示例菜品不写入真实购物车,由真实菜单重新选择
  if (wasGuest) return
  cartStore.addDish(dish)
}

async function increaseDish (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return

  const wasGuest = isGuestMode.value
  if (wasGuest && !(await requireLogin('点单'))) return
  if (wasGuest) return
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
  return categoryName.trim() === '今日推荐' ? 'star' : 'deco-dish'
}

function openDishDetail (dishId: string) {
  const dish = dishMap.value[dishId]
  if (!dish) return
  Taro.navigateTo({ url: buildDishDetailRoute(dish.id) })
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
    confirmColor: themeStore.chrome.confirm,
    cancelText: '再想想'
  }).then(({ confirm }) => {
    if (!confirm) return
    cartStore.clearCart()
    isCartOpen.value = false
  })
}

async function submitOrder () {
  const wasGuest = isGuestMode.value
  if (wasGuest) {
    await requireLogin('提交订单')
    return
  }

  if (cartStore.totalCount <= 0 || orderStore.isSubmitting) {
    Taro.showToast({
      title: '先选几道菜吧',
      icon: 'none'
    })
    return
  }

  topUpSubscriptionsOnUserGesture()

  try {
    const order = await orderStore.submitOrder([...cartStore.cartItems])
    if (!order) return

    cartStore.clearCart()
    isCartOpen.value = false
    Taro.showToast({
      title: '订单已提交',
      icon: 'success'
    })
    await switchPrimaryTab(ORDERS_ROUTE)
  } catch {
    Taro.showToast({
      title: '提交失败',
      icon: 'none'
    })
  }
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
  box-shadow: 2rpx 2rpx 0 var(--brand-shadow);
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

.guest-banner {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 12rpx 32rpx 0;
  padding: 18rpx 22rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--card);
}

.guest-banner__badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  color: #fff;
  font-size: 20rpx;
  background: var(--primary);
}

.guest-banner__text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2rpx;
}

.guest-banner__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: bold;
}

.guest-banner__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.guest-banner__action {
  flex-shrink: 0;
  padding: 0 24rpx;
  height: 56rpx;
  line-height: 56rpx;
  border-radius: 999rpx;
  color: #fff;
  font-size: 24rpx;
  background: var(--primary);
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
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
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
  background: var(--surface);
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
  box-shadow: 2rpx 2rpx 0 var(--brand-shadow);
}

.menu-content {
  flex: 1;
  width: calc(100% - 166rpx);
  height: 100%;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  padding: 16rpx 24rpx 32rpx;
}

.category-section {
  display: block;
  width: 100%;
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
  box-shadow: 0 -6rpx 20rpx var(--ink-shadow);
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
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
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
