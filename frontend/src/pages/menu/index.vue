<template>
  <page-shell current-tab="menu" :scrollable="false">
    <view class="menu-page">
      <view class="menu-greeting">
        <text class="menu-greeting__title">{{ mealGreeting }}</text>
        <text class="menu-greeting__date">{{ todayStamp }}</text>
      </view>
      <view class="menu-header">
        <view class="menu-header-search">
          <line-icon class="menu-header-search__icon" name="search" size="32rpx" />
          <input
            v-model="searchKeyword"
            class="menu-header-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜想吃的菜"
          />
          <view
            v-if="searchKeyword"
            class="menu-header-search__clear"
            aria-label="清空搜索"
            role="button"
            @tap="clearSearch"
          >
            <line-icon name="close" size="22rpx" />
          </view>
        </view>
        <button
          v-if="allDishes.length > 0"
          class="menu-random-pill"
          hover-class="menu-random-pill--pressed"
          @tap="openRandomPicker"
        >
          <line-icon name="star" size="30rpx" />
          <text>今天吃啥</text>
        </button>
      </view>

      <view v-if="isGuestMode" class="guest-banner">
        <view class="guest-banner__badge">示例</view>
        <view class="guest-banner__text">
          <text class="guest-banner__title">这是示例菜单</text>
          <text class="guest-banner__desc">登录后展示你们小家的真实菜单</text>
        </view>
        <button class="guest-banner__action" @tap="handleGuestLogin">去登录</button>
      </view>

      <view v-if="isMenuLoading" class="menu-skeleton">
        <view class="menu-skeleton__sidebar">
          <view v-for="idx in 5" :key="idx" class="skeleton-block menu-skeleton__cat" />
        </view>
        <view class="menu-skeleton__content">
          <view class="skeleton-block menu-skeleton__heading" />
          <view v-for="idx in 4" :key="idx" class="menu-skeleton__card journal-card">
            <view class="skeleton-block menu-skeleton__thumb" />
            <view class="menu-skeleton__lines">
              <view class="skeleton-block menu-skeleton__line menu-skeleton__line--title" />
              <view class="skeleton-block menu-skeleton__line menu-skeleton__line--tag" />
              <view class="skeleton-block menu-skeleton__line menu-skeleton__line--desc" />
            </view>
          </view>
        </view>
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
              <text class="sidebar-item__label">{{ category.name }}</text>
              <text v-if="categorySelectedCountMap[category.id]" class="sidebar-item__badge">
                {{ categorySelectedCountMap[category.id] }}
              </text>
            </button>
          </scroll-view>
        </view>

        <scroll-view
          :scroll-y="true"
          :scroll-with-animation="true"
          :enable-flex="true"
          :refresher-enabled="!isGuestMode"
          :refresher-triggered="isPullRefreshing"
          refresher-background="transparent"
          class="menu-content"
          :class="{ 'menu-content--with-cart': hasCartItems }"
          :scroll-into-view="contentScrollTargetId"
          @scroll="syncCategoryFromContentScroll"
          @refresherrefresh="handlePullRefresh"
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
            <line-icon name="deco-cluster" size="88rpx" />
            <text class="menu-search-empty__title">没有找到这道菜</text>
            <text class="menu-search-empty__desc">换个关键词试试看</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <template #floating>
      <view v-if="hasCartItems && !isCartOpen" class="cart-zone">
        <view class="cart-bar">
          <view class="cart-icon" @tap.stop="toggleCart">
            <line-icon class="cart-icon__glyph" name="cart" size="50rpx" />
            <text class="cart-count" :class="{ 'cart-count--bump': isCartBumping }">{{ cartStore.totalCount }}</text>
          </view>
          <view class="cart-summary" @tap.stop="toggleCart">
            <text class="cart-total">已选 {{ cartStore.totalCount }} 道菜</text>
            <text class="cart-hint">{{ orderNote.trim() ? `备注：${orderNote.trim()}` : '点开看清单或写备注' }}</text>
          </view>
          <button
            class="btn-submit"
            :class="{ 'btn-submit--disabled': cartStore.totalCount <= 0 || orderStore.isSubmitting }"
            @tap="submitOrder"
          >
            {{ orderStore.isSubmitting ? '提交中…' : '提交订单' }}
          </button>
        </view>
      </view>

      <!-- 统一全局底部弹窗：已选菜篮 + 订单备注 -->
      <app-bottom-sheet
        :open="isCartOpen && hasCartItems"
        title="今晚的菜篮"
        :description="`已选 ${cartStore.totalCount} 道菜 · 可顺手给主厨留一句备注`"
        icon="cart"
        height="74vh"
        :busy="orderStore.isSubmitting"
        @close="closeCart"
      >
        <view class="cart-sheet">
          <view class="cart-sheet-group">
            <view class="panel-header">
              <text class="panel-header__title">已选菜品</text>
              <button class="clear-btn" @tap="confirmClearCart">清空菜篮</button>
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
                  <line-icon name="hot-dish" size="42rpx" />
                </view>
                <view class="cart-item__info">
                  <text class="cart-item__name">{{ item.name }}</text>
                </view>
                <view class="cart-item__actions">
                  <view class="qty-btn" @tap.stop="changeCartItemQuantity(item.id, -1)">
                    <line-icon name="quantity-minus-deco" size="44rpx" />
                  </view>
                  <text class="qty-num">{{ item.quantity }}</text>
                  <view class="qty-btn" @tap.stop="changeCartItemQuantity(item.id, 1)">
                    <line-icon name="quantity-add-deco" size="44rpx" />
                  </view>
                </view>
              </view>
            </view>
          </view>

          <!-- 餐次备注输入 + 快捷口味标签 -->
          <view class="cart-sheet-group">
            <view class="panel-header">
              <text class="panel-header__title">给主厨留个备注（选填）</text>
              <text class="cart-note__count">{{ orderNote.length }}/80</text>
            </view>
            <view class="cart-note-chips">
              <button
                v-for="tag in ORDER_NOTE_PRESETS"
                :key="tag"
                :class="['cart-note-chip', { 'cart-note-chip--active': orderNote.includes(tag) }]"
                @tap="toggleOrderNoteTag(tag)"
              >
                {{ tag }}
              </button>
            </view>
            <input
              v-model="orderNote"
              class="cart-note-input"
              maxlength="80"
              placeholder="比如：微辣少盐、七点左右开饭"
            />
          </view>
        </view>

        <template #footer>
          <view class="cart-sheet-footer">
            <view class="cart-sheet-footer__info">
              <text class="panel-footer__label">共 {{ cartStore.totalCount }} 份菜品</text>
              <text class="panel-footer__price">约 ¥{{ cartStore.estimatedTotalPrice }}</text>
            </view>
            <button
              class="cart-sheet-footer__submit"
              :disabled="cartStore.totalCount <= 0 || orderStore.isSubmitting"
              @tap="submitOrder"
            >
              {{ orderStore.isSubmitting ? '提交中…' : '确认提交订单' }}
            </button>
          </view>
        </template>
      </app-bottom-sheet>

      <!-- 统一全局底部弹窗：今天吃什么随机抽菜签 -->
      <app-bottom-sheet
        :open="isRandomPickerOpen"
        title="今天吃什么"
        description="抽一张菜签试试灵感，不满意可以继续换"
        icon="star"
        height="66vh"
        @close="closeRandomPicker"
      >
        <view v-if="randomPickedDish" class="random-dish" :class="{ 'random-dish--rolling': isRollingRandom }">
          <view class="random-dish__media">
            <image
              v-if="getRandomDishImageSrc(randomPickedDish)"
              class="random-dish__img"
              :src="getRandomDishImageSrc(randomPickedDish)"
              mode="aspectFill"
              @error="markCartImageFailed(randomPickedDish.imageUrl, randomPickedDish.id)"
            />
            <view v-else class="random-dish__empty">
              <line-icon name="hot-dish" size="76rpx" />
            </view>
          </view>
          <text class="random-dish__name">{{ randomPickedDish.name }}</text>
          <view v-if="randomPickedDish.tags.length > 0" class="random-dish__tags">
            <text v-for="tag in randomPickedDish.tags.slice(0, 3)" :key="tag" class="random-dish__tag">{{ tag }}</text>
          </view>
          <text v-if="randomPickedDish.description" class="random-dish__desc">{{ randomPickedDish.description }}</text>
        </view>

        <template #footer>
          <view class="random-dialog__actions">
            <button class="random-dialog__reroll" :disabled="isRollingRandom" @tap="rollRandomDish">
              换一道
            </button>
            <button class="random-dialog__pick" :disabled="isRollingRandom || !randomPickedDish" @tap="pickRandomDishToCart">
              加入今晚菜单
            </button>
          </view>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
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
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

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
const isPullRefreshing = ref(false)
const isCartBumping = ref(false)
const isRandomPickerOpen = ref(false)
const isRollingRandom = ref(false)
const randomPickedDish = ref<Dish | null>(null)
let cartBumpTimer: ReturnType<typeof setTimeout> | null = null
let randomRollTimer: ReturnType<typeof setTimeout> | null = null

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

const allDishes = computed(() => categories.value.flatMap(category => category.dishes))

const dishMap = computed(() => {
  return allDishes.value.reduce<Record<string, Dish>>((map, dish) => {
    map[dish.id] = dish
    return map
  }, {})
})

const countMap = computed(() => cartStore.countMap)
const categorySelectedCountMap = computed(() => {
  return categories.value.reduce<Record<string, number>>((map, category) => {
    const total = category.dishes.reduce((sum, dish) => sum + (countMap.value[dish.id] ?? 0), 0)
    if (total > 0) map[category.id] = total
    return map
  }, {})
})
const hasCartItems = computed(() => cartStore.totalCount > 0)
const mealGreeting = ref(getMealGreeting())
const todayStamp = ref(getTodayStamp())
const isMenuLoading = computed(() => menuStore.isLoading && categories.value.length === 0)
const isMenuError = computed(() => Boolean(menuStore.lastError))
const isMenuEmpty = computed(() => !menuStore.isLoading && !menuStore.lastError && categories.value.length === 0)
const menuErrorMessage = computed(() => menuStore.lastError ?? '请稍后再试')

useDidShow(() => {
  syncCustomTabBar('menu')
  mealGreeting.value = getMealGreeting()
  todayStamp.value = getTodayStamp()
  updateRpxRatio()
  void loadMenu()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
  }
})

function getMealGreeting () {
  const hour = new Date().getHours()
  if (hour < 10) return '早安，今天想吃什么'
  if (hour < 14) return '午安，今天想吃什么'
  if (hour < 17) return '下午好，来点喜欢的吧'
  if (hour < 21) return '晚上好，今晚吃点什么'
  return '夜深了，想加顿夜宵吗'
}

function getTodayStamp () {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${month}.${day}`
}

watch(visibleCategories, nextCategories => {
  if (nextCategories.some(category => category.id === activeCategoryId.value)) return
  activeCategoryId.value = nextCategories[0]?.id ?? ''
  contentScrollTargetId.value = ''
})

watch([searchKeyword, activeCategoryId], ([search, activeSection]) => {
  pageSessionStore.patch(MENU_ROUTE, { search, activeSection })
})

watch(hasCartItems, next => {
  if (!next) isCartOpen.value = false
})

watch(() => cartStore.totalCount, (next, prev) => {
  if (next > (prev ?? 0)) {
    isCartBumping.value = true
    if (cartBumpTimer) clearTimeout(cartBumpTimer)
    cartBumpTimer = setTimeout(() => {
      isCartBumping.value = false
      cartBumpTimer = null
    }, 240)
  }
})

onUnmounted(() => {
  if (cartBumpTimer) clearTimeout(cartBumpTimer)
  if (randomRollTimer) clearTimeout(randomRollTimer)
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

async function handlePullRefresh () {
  if (isGuestMode.value || isPullRefreshing.value) return
  isPullRefreshing.value = true
  triggerLightHaptic()
  try {
    await loadMenu(true)
  } finally {
    isPullRefreshing.value = false
  }
}

function clearSearch () {
  triggerLightHaptic()
  searchKeyword.value = ''
}

function changeCartItemQuantity (dishId: string, delta: number) {
  triggerLightHaptic()
  cartStore.changeQuantity(dishId, delta)
}

function getRandomDishImageSrc (dish: Dish) {
  return getCartImageSrc(dish.imageUrl, dish.id)
}

function openRandomPicker () {
  if (allDishes.value.length === 0) return
  isRandomPickerOpen.value = true
  rollRandomDish()
}

function closeRandomPicker () {
  if (randomRollTimer) {
    clearTimeout(randomRollTimer)
    randomRollTimer = null
  }
  isRollingRandom.value = false
  isRandomPickerOpen.value = false
}

function pickRandomCandidate (excludeId?: string) {
  const list = allDishes.value
  if (list.length <= 1) return list[0] ?? null
  const filtered = excludeId ? list.filter(dish => dish.id !== excludeId) : list
  const pool = filtered.length > 0 ? filtered : list
  return pool[Math.floor(Math.random() * pool.length)] ?? null
}

function rollRandomDish () {
  if (allDishes.value.length === 0) return
  if (randomRollTimer) clearTimeout(randomRollTimer)
  triggerLightHaptic()
  isRollingRandom.value = true
  const previousId = randomPickedDish.value?.id
  let step = 0
  const totalSteps = allDishes.value.length > 1 ? 5 : 1

  const tick = () => {
    step += 1
    const isFinal = step >= totalSteps
    randomPickedDish.value = pickRandomCandidate(isFinal ? previousId : randomPickedDish.value?.id)
    if (isFinal) {
      isRollingRandom.value = false
      randomRollTimer = null
      return
    }
    randomRollTimer = setTimeout(tick, 68)
  }

  tick()
}

async function pickRandomDishToCart () {
  const dish = randomPickedDish.value
  if (!dish || isRollingRandom.value) return
  const wasGuest = isGuestMode.value
  if (wasGuest && !(await requireLogin('点单'))) return
  if (wasGuest) {
    closeRandomPicker()
    return
  }
  triggerMediumHaptic()
  cartStore.addDish(dish)
  closeRandomPicker()
  Taro.showToast({ title: `已加入「${dish.name}」`, icon: 'none' })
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
  if (activeCategoryId.value !== categoryId) {
    triggerLightHaptic()
  }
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

const ORDER_NOTE_PRESETS = ['少盐少油', '微辣就好', '多放点葱', '不要香菜'] as const
const orderNote = ref('')

function toggleOrderNoteTag (tag: string) {
  triggerLightHaptic()
  const current = orderNote.value.trim()
  if (current.includes(tag)) {
    orderNote.value = current
      .replace(new RegExp(`(、\\s*)?${tag}|${tag}(\\s*、)?`, 'g'), '')
      .replace(/^、+|、+$/g, '')
      .trim()
    return
  }
  orderNote.value = (current ? `${current}、${tag}` : tag).slice(0, 80)
}

function toggleCart () {
  triggerLightHaptic()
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
    orderNote.value = ''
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
    const order = await orderStore.submitOrder([...cartStore.cartItems], orderNote.value)
    if (!order) return

    cartStore.clearCart()
    orderNote.value = ''
    isCartOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({
      title: '点好啦，等开饭',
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
.menu-greeting {
  display: flex;
  min-height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
  padding: 10rpx var(--capsule-safe-right) 0 28rpx;
}

.menu-greeting__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-greeting__date {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 21rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.menu-header {
  display: flex;
  height: 82rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 14rpx;
  padding: 8rpx 28rpx 6rpx;
}

.menu-header-search {
  display: flex;
  flex: 1;
  min-width: 0;
  height: 68rpx;
  align-items: center;
  gap: 12rpx;
  padding: 0 20rpx 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.menu-header-search__icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.menu-header-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  color: var(--text);
  font-size: 25rpx;
  font-family: var(--font-body);
}

.menu-header-search__clear {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.menu-random-pill {
  display: flex;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
  box-shadow: var(--card-shadow-sm);
  transition: transform 120ms ease, background-color 120ms ease;
}

.menu-random-pill--pressed {
  transform: scale(0.96);
  background: var(--paper-warm);
}

.guest-banner {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 12rpx 28rpx 4rpx;
  padding: 18rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.guest-banner__badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
  background: var(--primary-bg);
}

.guest-banner__text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4rpx;
}

.guest-banner__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 600;
}

.guest-banner__desc {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.guest-banner__action {
  flex-shrink: 0;
  padding: 0 26rpx;
  height: 58rpx;
  line-height: 58rpx;
  border-radius: var(--radius-pill);
  color: #fff;
  font-size: 23rpx;
  font-weight: 600;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.menu-page {
  display: flex;
  flex-direction: column;
  height: 100%;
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
  margin-top: 20rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.menu-state__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.55;
}

.menu-state__action {
  margin-top: 28rpx;
  padding: 16rpx 38rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.menu-state__action[disabled] {
  background: var(--gray-bg);
  color: var(--text-muted);
  box-shadow: none;
}

.sidebar {
  display: flex;
  width: 164rpx;
  height: 100%;
  min-height: 0;
  flex-shrink: 0;
  flex-direction: column;
  padding: 16rpx 10rpx 24rpx 14rpx;
  background: rgba(255, 255, 255, 0.34);
}

.sidebar-list {
  flex: 1;
  min-height: 0;
}

.sidebar-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 76rpx;
  align-items: center;
  justify-content: center;
  padding: 16rpx 12rpx;
  margin-bottom: 10rpx;
  border: 0;
  border-radius: 20rpx;
  background: transparent;
  color: var(--text-secondary);
  text-align: center;
  font-size: 24rpx;
  font-weight: 500;
  font-family: var(--font-body);
  line-height: 1.3;
  transition: background-color 160ms ease, color 160ms ease;
}

.sidebar-item__label {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-item__badge {
  position: absolute;
  top: 6rpx;
  right: 6rpx;
  min-width: 28rpx;
  height: 28rpx;
  padding: 0 7rpx;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-family: var(--font-num);
  font-size: 18rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 28rpx;
  text-align: center;
}

.menu-skeleton {
  display: flex;
  flex: 1;
  min-height: 0;
  margin-top: 8rpx;
  overflow: hidden;
}

.menu-skeleton__sidebar {
  display: flex;
  width: 164rpx;
  flex-shrink: 0;
  flex-direction: column;
  gap: 14rpx;
  padding: 20rpx 14rpx;
}

.menu-skeleton__cat {
  width: 100%;
  height: 60rpx;
  border-radius: 18rpx;
}

.menu-skeleton__content {
  flex: 1;
  min-width: 0;
  padding: 18rpx 24rpx 24rpx 18rpx;
}

.menu-skeleton__heading {
  width: 140rpx;
  height: 30rpx;
  margin-bottom: 18rpx;
}

.menu-skeleton__card {
  display: flex;
  gap: 20rpx;
  padding: 20rpx;
  margin-bottom: 20rpx;
}

.menu-skeleton__thumb {
  width: 156rpx;
  height: 156rpx;
  flex-shrink: 0;
  border-radius: 18rpx;
}

.menu-skeleton__lines {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 14rpx;
  padding-top: 8rpx;
}

.menu-skeleton__line {
  height: 24rpx;
}

.menu-skeleton__line--title {
  width: 72%;
  height: 28rpx;
}

.menu-skeleton__line--tag {
  width: 44%;
  height: 22rpx;
  border-radius: 999rpx;
}

.menu-skeleton__line--desc {
  width: 90%;
  height: 22rpx;
}

.sidebar-item--active {
  background: var(--card);
  color: var(--primary);
  font-weight: 600;
  box-shadow: var(--card-shadow-sm);
}

.sidebar-item--active::before {
  content: '';
  position: absolute;
  left: 6rpx;
  top: 50%;
  width: 6rpx;
  height: 26rpx;
  border-radius: 999rpx;
  background: var(--primary);
  transform: translateY(-50%);
}

.menu-content {
  flex: 1;
  width: calc(100% - 164rpx);
  height: 100%;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  padding: 12rpx 24rpx 36rpx 18rpx;
}

.menu-content--with-cart {
  padding-bottom: 168rpx;
}

.category-section {
  display: block;
  width: 100%;
  margin-bottom: 10rpx;
}

.category-title {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx 4rpx 14rpx;
  font-size: 27rpx;
  font-weight: 600;
  color: var(--text-secondary);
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
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
}

.menu-search-empty__desc {
  font-size: 22rpx;
}

// ── Floating capsule cart zone ──
.cart-dismiss-layer {
  position: fixed;
  inset: 0;
  z-index: 99;
  background: var(--overlay);
  animation: sheet-fade-in 160ms ease-out;
}

.cart-zone {
  position: fixed;
  right: 28rpx;
  bottom: calc(var(--tab-height) + env(safe-area-inset-bottom) + 18rpx);
  left: 28rpx;
  z-index: 100;
  animation: cart-pop-in 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cart-bar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 16rpx;
  height: 104rpx;
  padding: 0 18rpx 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: 0 12rpx 32rpx var(--ink-shadow);
}

.cart-icon {
  position: relative;
  display: flex;
  align-items: center;
  width: 68rpx;
  height: 68rpx;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  overflow: visible;
}

.cart-icon__glyph {
  position: relative;
  z-index: 1;
  overflow: visible;
}

.cart-count {
  position: absolute;
  top: -6rpx;
  right: -8rpx;
  z-index: 2;
  min-width: 34rpx;
  height: 34rpx;
  padding: 0 8rpx;
  border: 2rpx solid var(--card);
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-count--bump {
  animation: badge-bump 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cart-summary {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
  min-width: 0;
  flex: 1;
}

.cart-total {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text);
}

.cart-hint {
  font-size: 20rpx;
  color: var(--text-muted);
}

.btn-submit {
  margin-left: auto;
  margin-right: 0;
  flex-shrink: 0;
  height: 74rpx;
  padding: 0 34rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 25rpx;
  font-weight: 600;
  font-family: var(--font-body);
  line-height: 74rpx;
  box-shadow: var(--cta-shadow);
}

.btn-submit--disabled {
  background: var(--gray-bg);
  color: var(--text-muted);
  box-shadow: none;
}

.cart-sheet {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.cart-sheet-group {
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 14rpx;
  border-bottom: 1rpx dashed var(--border-soft);
}

.panel-header__title {
  font-size: 25rpx;
  font-weight: 700;
  color: var(--text);
}

.clear-btn {
  margin: 0;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  font-size: 20rpx;
  font-weight: 600;
  color: var(--danger);
  line-height: 1.2;
}

.clear-btn::after,
.cart-note-chip::after,
.cart-sheet-footer__submit::after,
.random-dialog__reroll::after,
.random-dialog__pick::after {
  border: 0;
}

.cart-list {
  padding-top: 4rpx;
}

.cart-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx dashed var(--border-soft);
}

.cart-item:last-child {
  padding-bottom: 4rpx;
  border-bottom: none;
}

.cart-item__thumb {
  width: 78rpx;
  height: 78rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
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
  display: block;
  overflow: hidden;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cart-item__actions {
  display: flex;
  align-items: center;
  gap: 6rpx;
  flex-shrink: 0;
}

.qty-btn {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.qty-num {
  min-width: 34rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 27rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 48rpx;
  text-align: center;
}

.cart-note__count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.cart-note-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.cart-note-chip {
  display: flex;
  height: 50rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 500;
  line-height: 1;
}

.cart-note-chip--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.cart-note-input {
  width: 100%;
  height: 76rpx;
  margin-top: 14rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  box-sizing: border-box;
}

.cart-sheet-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.cart-sheet-footer__info {
  display: flex;
  flex-direction: column;
  gap: 2rpx;
}

.panel-footer__label {
  font-size: 21rpx;
  color: var(--text-secondary);
}

.panel-footer__price {
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--primary-strong);
  line-height: 1.1;
}

.cart-sheet-footer__submit {
  display: flex;
  height: 80rpx;
  flex: 1;
  max-width: 360rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.cart-sheet-footer__submit[disabled] {
  opacity: 0.55;
  box-shadow: none;
}

// ── 「今天吃什么」随机抽菜签 ──
.random-dish {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--paper);
  text-align: center;
  transition: opacity 120ms ease, transform 120ms ease;
}

.random-dish--rolling {
  opacity: 0.72;
  transform: scale(0.97);
}

.random-dish__media {
  width: 260rpx;
  height: 260rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 28rpx;
  background: var(--paper-warm);
  box-shadow: var(--card-shadow-sm);
}

.random-dish__img {
  display: block;
  width: 100%;
  height: 100%;
}

.random-dish__empty {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.random-dish__name {
  display: block;
  margin-top: 22rpx;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
}

.random-dish__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10rpx;
  margin-top: 12rpx;
}

.random-dish__tag {
  padding: 5rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
}

.random-dish__desc {
  display: -webkit-box;
  max-width: 480rpx;
  margin-top: 12rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.random-dialog__actions {
  display: flex;
  gap: 14rpx;
}

.random-dialog__reroll,
.random-dialog__pick {
  display: flex;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
}

.random-dialog__reroll {
  flex: 1;
  border: 1rpx solid var(--border);
  background: var(--paper-warm);
  color: var(--text);
}

.random-dialog__pick {
  flex: 1.6;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.random-dialog__reroll[disabled],
.random-dialog__pick[disabled] {
  opacity: 0.56;
  box-shadow: none;
}
</style>
