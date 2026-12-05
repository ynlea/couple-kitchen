<template>
  <page-shell
    show-back
    back-title="订单详情"
    :back-fallback-url="ORDERS_ROUTE"
  >
    <view v-if="pageState === 'loading'" class="order-state">
      <view class="order-state__card journal-card">
        <view class="washi-strip" />
        <line-icon name="file" size="84rpx" />
        <text class="order-state__title">订单详情加载中</text>
        <text class="order-state__desc">正在整理这次点餐记录</text>
      </view>
    </view>

    <view v-else-if="pageState === 'unavailable'" class="order-state">
      <view class="order-state__card journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="84rpx" />
        <text class="order-state__title">这份订单暂时无法查看</text>
        <text class="order-state__desc">订单可能已失效，或当前账号没有查看权限</text>
      </view>
    </view>

    <view v-else-if="pageState === 'retryable'" class="order-state">
      <view class="order-state__card journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="84rpx" />
        <text class="order-state__title">订单加载失败</text>
        <text class="order-state__desc">{{ loadError || '网络似乎开了小差，请稍后重试' }}</text>
        <button class="order-state__action" @tap="retryLoad">重新加载</button>
      </view>
    </view>

    <view v-else-if="order" class="order-detail" :class="{ 'order-detail--with-action': showBottomBar }">
      <view v-if="refreshError" class="refresh-notice">
        <view class="refresh-notice__copy">
          <line-icon name="info" size="32rpx" />
          <text>最新信息同步失败，当前展示上次加载结果</text>
        </view>
        <button class="refresh-notice__action" @tap="retryLoad">重试</button>
      </view>

      <!-- 顶部樱花丝绒状态大卡 + 进度节点 -->
      <view class="status-summary journal-card">
        <view class="washi-strip" />
        <view class="status-summary__orb" />
        <line-icon class="status-summary__flower" name="deco-petal" size="46rpx" />

        <view class="status-summary__top">
          <view class="status-summary__badge" :class="`status-summary__badge--${order.status}`">
            <line-icon :name="statusIcon" size="30rpx" />
            <text>{{ ORDER_STATUS_LABELS[order.status] }}</text>
          </view>
          <text class="status-summary__meal">{{ mealLabel }}</text>
        </view>

        <text class="status-summary__title">{{ statusTitle }}</text>
        <text class="status-summary__time">{{ formatOrderDateTime(order.submittedAt) }} 提交</text>

        <!-- 三阶段可视化进度条（非取消状态展示） -->
        <view v-if="order.status !== 'cancelled'" class="status-steps">
          <view
            v-for="(step, idx) in ORDER_PROGRESS_STEPS"
            :key="step.key"
            class="status-step"
            :class="{
              'status-step--done': idx < currentStepIndex,
              'status-step--current': idx === currentStepIndex
            }"
          >
            <view class="status-step__dot" />
            <text class="status-step__label">{{ step.label }}</text>
            <view v-if="idx < ORDER_PROGRESS_STEPS.length - 1" class="status-step__line" />
          </view>
        </view>
      </view>

      <!-- 菜品明细（点菜品可跳菜单详情） -->
      <view class="detail-section journal-card">
        <view class="washi-strip" />
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="deco-dish" size="34rpx" />
            <view>
              <text class="section-heading__title">本次菜品</text>
              <text class="section-heading__meta">共 {{ totalQuantity }} 份 · 点菜品可看做法与评价</text>
            </view>
          </view>
          <text v-if="order.status === 'done' && pendingReviewCount > 0" class="section-heading__pending">
            {{ pendingReviewCount }} 道待评价
          </text>
        </view>

        <view v-if="order.items.length > 0" class="order-items">
          <view v-for="item in order.items" :key="item.id" class="order-item">
            <view
              class="order-item__main"
              hover-class="order-item__main--pressed"
              @tap="openDishDetail(item.dishId)"
            >
              <view class="order-item__image-wrap">
                <image
                  v-if="canShowItemImage(item)"
                  class="order-item__image"
                  :src="getItemImageSrc(item)"
                  mode="aspectFill"
                  :aria-label="`${item.name} 的订单图片`"
                  @error="markImageFailed(getItemImageKey(item))"
                />
                <view v-else class="order-item__image-empty">
                  <line-icon name="hot-dish" size="46rpx" />
                </view>
              </view>

              <view class="order-item__content">
                <view class="order-item__name-row">
                  <text class="order-item__name">{{ item.name }}</text>
                  <line-icon class="order-item__link-arrow" name="arrow-right" size="22rpx" />
                </view>
                <view class="order-item__pricing">
                  <text>数量 x{{ item.quantity }}</text>
                  <text v-if="typeof item.unitPrice === 'number'">单价 {{ formatAmount(item.unitPrice) }}</text>
                </view>
              </view>

              <view class="order-item__amount">
                <text v-if="typeof item.unitPrice === 'number'">{{ formatAmount(item.unitPrice * item.quantity) }}</text>
                <text v-else>价格待确认</text>
              </view>
            </view>

            <view class="item-review" :class="{ 'item-review--empty': !item.review }">
              <view v-if="item.review" class="item-review__record">
                <image
                  v-if="canShowReviewPhoto(item)"
                  class="item-review__photo"
                  :src="getReviewPhotoSrc(item)"
                  mode="aspectFill"
                  aria-label="预览评价照片"
                  role="button"
                  @tap.stop="previewReviewPhoto(item)"
                  @error="markImageFailed(getReviewPhotoKey(item))"
                />
                <view v-else-if="item.review.photoUrl" class="item-review__photo item-review__photo--empty">
                  <line-icon name="photo-frame" size="36rpx" />
                </view>

                <view class="item-review__copy">
                  <view class="item-review__meta">
                    <text class="item-review__state">已评价</text>
                    <text v-if="item.review.rating" class="item-review__rating">
                      {{ DISH_REVIEW_RATING_LABELS[item.review.rating] }}
                    </text>
                  </view>
                  <text v-if="item.review.note" class="item-review__note">{{ item.review.note }}</text>
                  <text v-else class="item-review__note item-review__note--muted">已留下这道菜的记录</text>
                </view>
              </view>
              <view v-else class="item-review__empty-copy">
                <line-icon name="note" size="28rpx" />
                <text>{{ getEmptyReviewText() }}</text>
              </view>

              <button
                v-if="order.status === 'done'"
                class="item-review__action"
                :class="{ 'item-review__action--primary': !item.review }"
                hover-class="order-btn--pressed"
                :aria-label="`${item.review ? '编辑' : '评价'}${item.name}`"
                @tap="openItemReview(item.id)"
              >
                {{ item.review ? '编辑评价' : '去评价' }}
              </button>
            </view>
          </view>
        </view>

        <view v-else class="items-empty">
          <line-icon name="hot-dish" size="64rpx" />
          <text>这份订单暂时没有菜品记录</text>
        </view>

        <!-- 本顿厨房联动入口：加入买菜清单 + 进入本顿烹饪模式 -->
        <view v-if="order.items.length > 0 && order.status !== 'cancelled'" class="order-kitchen-bar">
          <button
            class="order-kitchen-btn"
            hover-class="order-btn--pressed"
            @tap="openShoppingImport"
          >
            <line-icon name="cart" size="26rpx" />
            <text>加入买菜清单</text>
          </button>
          <button
            class="order-kitchen-btn order-kitchen-btn--primary"
            hover-class="order-btn--pressed"
            @tap="openOrderCooking"
          >
            <line-icon name="kitchen" size="26rpx" />
            <text>本顿烹饪模式</text>
          </button>
        </view>
      </view>

      <!-- 备注 -->
      <view v-if="order.note" class="detail-section journal-card detail-section--compact">
        <view class="washi-strip" />
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="note" size="32rpx" />
            <text class="section-heading__title">订单备注</text>
          </view>
        </view>
        <text class="order-note">{{ order.note }}</text>
      </view>

      <!-- 订单信息 -->
      <view class="detail-section journal-card detail-section--compact">
        <view class="washi-strip" />
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="file" size="32rpx" />
            <text class="section-heading__title">订单信息</text>
          </view>
        </view>
        <view class="order-info">
          <view class="order-info__row" @tap="copyOrderId">
            <text>订单号</text>
            <view class="order-info__id-wrap">
              <text class="order-info__value order-info__value--id">{{ order.id }}</text>
              <text class="order-info__copy">复制</text>
            </view>
          </view>
          <view class="order-info__row">
            <text>创建时间</text>
            <text class="order-info__value">{{ formatOrderDateTime(order.createdAt) }}</text>
          </view>
          <view class="order-info__row">
            <text>提交时间</text>
            <text class="order-info__value">{{ formatOrderDateTime(order.submittedAt) }}</text>
          </view>
        </view>
      </view>

      <!-- 金额汇总 -->
      <view class="amount-summary journal-card">
        <view class="washi-strip" />
        <view class="petal-corner" />
        <view class="amount-summary__row">
          <text>菜品份数</text>
          <text class="amount-summary__num">{{ totalQuantity }} 份</text>
        </view>
        <view class="amount-summary__row amount-summary__row--total">
          <text>订单金额</text>
          <text class="amount-summary__total">{{ formatAmount(order.totalPrice) }}</text>
        </view>
      </view>
    </view>

    <!-- 底部常驻操作栏：状态推进 / 再来一单 / 继续评价 -->
    <template v-if="order && showBottomBar" #floating>
      <view class="order-dock">
        <template v-if="order.status === 'pending' || order.status === 'cooking'">
          <button
            class="order-dock__btn order-dock__btn--danger"
            hover-class="order-btn--pressed"
            :disabled="isOperating"
            @tap="handleCancelOrder"
          >
            取消订单
          </button>
          <button
            class="order-dock__btn order-dock__btn--primary"
            hover-class="order-btn--pressed"
            :disabled="isOperating"
            @tap="handleAdvanceOrder"
          >
            {{ isOperating ? '处理中…' : (order.status === 'pending' ? '接单开始制作' : '标记已做好') }}
          </button>
        </template>

        <template v-else-if="order.status === 'done' && pendingReviewCount > 0">
          <button
            v-if="order.items.length > 0"
            class="order-dock__btn order-dock__btn--secondary"
            hover-class="order-btn--pressed"
            @tap="handleReorder"
          >
            再来一单
          </button>
          <button
            class="order-dock__btn order-dock__btn--primary"
            hover-class="order-btn--pressed"
            @tap="openNextPendingReview"
          >
            继续评价（{{ pendingReviewCount }}）
          </button>
        </template>

        <template v-else-if="order.items.length > 0">
          <button
            class="order-dock__btn order-dock__btn--primary"
            hover-class="order-btn--pressed"
            @tap="handleReorder"
          >
            再来一单（加入 {{ totalQuantity }} 份到菜篮）
          </button>
        </template>
      </view>

      <shopping-import-sheet
        :open="isShoppingImportOpen"
        :order-id="order?.id"
        @close="isShoppingImportOpen = false"
      />
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, onUnmounted, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import ShoppingImportSheet from '../../components/shopping-import-sheet/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import {
  buildDishDetailRoute,
  buildOrderCookingRoute,
  buildOrderReviewRoute,
  MENU_ROUTE,
  ORDERS_ROUTE
} from '../../constants/navigation'
import { ORDER_STATUS_LABELS } from '../../constants/orders'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { useAuthStore } from '../../stores/auth'
import { useCartStore } from '../../stores/cart'
import { useOrderStore } from '../../stores/orders'
import { useThemeStore } from '../../stores/theme'
import type { RuntimeOrder, RuntimeOrderItem } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import { switchPrimaryTab } from '../../utils/navigation'
import {
  formatOrderDateTime,
  getOrderMealLabel,
  getOrderTotalQuantity,
  getPendingReviewItemCount
} from '../../utils/order-view'

type PageState = 'loading' | 'ready' | 'retryable' | 'unavailable'

const ORDER_PROGRESS_STEPS = [
  { key: 'pending', label: '已下单' },
  { key: 'cooking', label: '制作中' },
  { key: 'done', label: '已完成' }
] as const

const orderStore = useOrderStore()
const authStore = useAuthStore()
const cartStore = useCartStore()
const themeStore = useThemeStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()

const orderId = getOrderIdFromRoute()
const order = ref<RuntimeOrder | null>(null)
const pageState = ref<PageState>(orderId ? 'loading' : 'unavailable')
const loadError = ref('')
const refreshError = ref('')
const isOperating = ref(false)
const isShoppingImportOpen = ref(false)
let requestVersion = 0
let activeRequest: Promise<void> | null = null

const totalQuantity = computed(() => order.value ? getOrderTotalQuantity(order.value) : 0)
const mealLabel = computed(() => order.value ? getOrderMealLabel(order.value) : '')
const pendingReviewCount = computed(() => order.value ? getPendingReviewItemCount(order.value) : 0)
const firstPendingReviewItem = computed(() => {
  return order.value?.items.find(item => item.review == null) ?? null
})
const currentStepIndex = computed(() => {
  if (!order.value) return 0
  if (order.value.status === 'cooking') return 1
  if (order.value.status === 'done') return 2
  return 0
})
const showBottomBar = computed(() => {
  if (!order.value) return false
  if (order.value.status === 'pending' || order.value.status === 'cooking') return true
  if (order.value.status === 'done' && pendingReviewCount.value > 0) return true
  return order.value.items.length > 0
})
const statusTitle = computed(() => {
  if (!order.value) return ''
  if (order.value.status === 'pending') return '这份心意正在等待接单'
  if (order.value.status === 'cooking') return '厨房正在认真准备中'
  if (order.value.status === 'done') {
    return pendingReviewCount.value > 0 ? '这一餐已完成，等你记录感受' : '这一餐和评价都已完整留存'
  }
  return '这份订单已经取消'
})
const statusIcon = computed<'clock' | 'kitchen' | 'check' | 'close'>(() => {
  if (order.value?.status === 'cooking') return 'kitchen'
  if (order.value?.status === 'done') return 'check'
  if (order.value?.status === 'cancelled') return 'close'
  return 'clock'
})

useDidShow(() => {
  void loadOrderDetail()
})

onUnmounted(() => {
  requestVersion += 1
  activeRequest = null
})

function getOrderIdFromRoute () {
  const value = Taro.getCurrentInstance().router?.params?.orderId
  const normalized = typeof value === 'string' ? value.trim() : ''
  return /^[a-z0-9][a-z0-9_-]{7,127}$/i.test(normalized) ? normalized : ''
}

function openShoppingImport () {
  if (!order.value) return
  triggerLightHaptic()
  isShoppingImportOpen.value = true
}

function openOrderCooking () {
  if (!order.value) return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildOrderCookingRoute(order.value.id) })
}

function loadOrderDetail (force = false) {
  if (activeRequest) return activeRequest
  const request = performOrderLoad(force)
  activeRequest = request
  void request.finally(() => {
    if (activeRequest === request) activeRequest = null
  })
  return request
}

async function performOrderLoad (force: boolean) {
  if (!orderId) {
    order.value = null
    pageState.value = 'unavailable'
    return
  }

  const version = ++requestVersion
  const hadOrder = Boolean(order.value)
  loadError.value = ''
  refreshError.value = ''
  if (!hadOrder) pageState.value = 'loading'

  try {
    const allowed = await ensureMainPageAccess()
    if (version !== requestVersion || !allowed) return

    const loadedOrder = await orderStore.loadOrder(orderId, { force })
    if (version !== requestVersion) return

    order.value = loadedOrder
    pageState.value = 'ready'
  } catch (error) {
    if (version !== requestVersion) return

    if (error instanceof ApiError && error.statusCode === 401) {
      order.value = null
      pageState.value = 'loading'
      authStore.clearSession()
      await ensureMainPageAccess()
      return
    }

    if (isUnavailableError(error)) {
      order.value = null
      pageState.value = 'unavailable'
      return
    }

    const message = getRetryableErrorMessage(error)
    if (hadOrder && order.value) {
      pageState.value = 'ready'
      refreshError.value = message
      return
    }

    order.value = null
    pageState.value = 'retryable'
    loadError.value = message
  }
}

function retryLoad () {
  void loadOrderDetail(true)
}

function isUnavailableError (error: unknown) {
  return error instanceof ApiError &&
    error.statusCode >= 400 &&
    error.statusCode < 500 &&
    error.statusCode !== 401 &&
    error.statusCode !== 408 &&
    error.statusCode !== 429
}

function getRetryableErrorMessage (error: unknown) {
  if (error instanceof ApiError && error.statusCode >= 500) return '服务暂时不可用，请稍后重试'
  return error instanceof Error && error.message ? error.message : '网络连接失败，请稍后重试'
}

function getItemImageKey (item: RuntimeOrderItem) {
  return getImageCacheKey('order-detail-item', orderId, item.id, item.imageUrl)
}

function getItemImageSrc (item: RuntimeOrderItem) {
  return getDisplayImageUrl(item.imageUrl, getItemImageKey(item))
}

function canShowItemImage (item: RuntimeOrderItem) {
  return Boolean(item.imageUrl) && !hasImageFailed(getItemImageKey(item))
}

function getReviewPhotoKey (item: RuntimeOrderItem) {
  return getImageCacheKey('order-detail-review', orderId, item.id, item.review?.photoUrl, item.review?.updatedAt)
}

function getReviewPhotoSrc (item: RuntimeOrderItem) {
  return getDisplayImageUrl(item.review?.photoUrl, item.review?.updatedAt || item.review?.id)
}

function canShowReviewPhoto (item: RuntimeOrderItem) {
  return Boolean(item.review?.photoUrl) && !hasImageFailed(getReviewPhotoKey(item))
}

function previewReviewPhoto (item: RuntimeOrderItem) {
  const current = getReviewPhotoSrc(item)
  if (!current || !order.value) return

  const urls = order.value.items
    .map(getReviewPhotoSrc)
    .filter((url): url is string => Boolean(url))
  Taro.previewImage({ current, urls: urls.length > 0 ? urls : [current] })
}

function openDishDetail (dishId: string) {
  if (!dishId) return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildDishDetailRoute(dishId) })
}

function openItemReview (orderItemId: string) {
  if (!order.value || order.value.status !== 'done') return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildOrderReviewRoute(order.value.id, orderItemId) })
}

function openNextPendingReview () {
  if (!firstPendingReviewItem.value) return
  openItemReview(firstPendingReviewItem.value.id)
}

function copyOrderId () {
  if (!order.value) return
  triggerLightHaptic()
  void Taro.setClipboardData({
    data: order.value.id,
    success: () => {
      Taro.showToast({ title: '订单号已复制', icon: 'success' })
    }
  })
}

async function handleAdvanceOrder () {
  if (!order.value || isOperating.value) return
  const currentStatus = order.value.status
  if (currentStatus !== 'pending' && currentStatus !== 'cooking') return

  triggerLightHaptic()
  isOperating.value = true
  try {
    const updated = await orderStore.advanceOrder(order.value.id)
    order.value = updated
    triggerMediumHaptic()
    Taro.showToast({
      title: updated.status === 'cooking' ? '已接单，开始制作' : '已做好，可以去评价啦',
      icon: 'success'
    })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '操作失败，请重试',
      icon: 'none'
    })
  } finally {
    isOperating.value = false
  }
}

async function handleCancelOrder () {
  if (!order.value || isOperating.value) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '取消这份订单？',
    content: '取消后订单将变为已取消状态，不会计入已完成餐食。',
    confirmText: '确认取消',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  isOperating.value = true
  try {
    const updated = await orderStore.cancelOrder(order.value.id)
    order.value = updated
    triggerMediumHaptic()
    Taro.showToast({ title: '订单已取消', icon: 'none' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '取消失败，请重试',
      icon: 'none'
    })
  } finally {
    isOperating.value = false
  }
}

function handleReorder () {
  if (!order.value) return
  const added = cartStore.addOrderItems(order.value.items)
  if (added <= 0) {
    Taro.showToast({ title: '没有可重新加入的菜品', icon: 'none' })
    return
  }
  triggerMediumHaptic()
  Taro.showToast({ title: `已加入 ${added} 份到菜篮`, icon: 'success' })
  setTimeout(() => {
    void switchPrimaryTab(MENU_ROUTE)
  }, 450)
}

function getEmptyReviewText () {
  if (order.value?.status === 'done') return '这道菜还没有评价'
  if (order.value?.status === 'cancelled') return '订单已取消，无法评价'
  return '订单完成后可以记录评价'
}

function formatAmount (value: number) {
  return `¥${value.toFixed(2)}`
}
</script>

<style lang="scss">
.order-state {
  padding: 48rpx 28rpx;
}

.order-state__card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 64rpx 32rpx 52rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.order-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.order-state__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.order-state__action {
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.order-state__action::after,
.refresh-notice__action::after,
.item-review__action::after,
.order-dock__btn::after {
  border: 0;
}

.order-btn--pressed {
  transform: scale(0.96);
  opacity: 0.9;
}

.order-detail {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  gap: 18rpx;
  padding: 18rpx 28rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  color: var(--text);
}

.order-detail--with-action {
  padding-bottom: calc(164rpx + env(safe-area-inset-bottom));
}

.refresh-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 16rpx 20rpx;
  border: 1rpx solid var(--border);
  border-radius: 20rpx;
  background: var(--danger-bg);
}

.refresh-notice__copy {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--danger);
  font-size: 22rpx;
}

.refresh-notice__action {
  height: 52rpx;
  margin: 0;
  padding: 0 20rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 52rpx;
}

/* 顶部樱花状态卡 */
.status-summary {
  position: relative;
  overflow: hidden;
  padding: 28rpx 26rpx 26rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.status-summary__orb {
  position: absolute;
  top: -54rpx;
  right: -36rpx;
  width: 210rpx;
  height: 210rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.status-summary__flower {
  position: absolute;
  top: 22rpx;
  right: 22rpx;
  opacity: 0.72;
  pointer-events: none;
}

.status-summary__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.status-summary__badge {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  font-size: 22rpx;
  font-weight: 700;
}

.status-summary__badge--pending {
  background: var(--card);
  color: var(--primary-strong);
  border: 1rpx solid var(--border);
}

.status-summary__badge--cooking {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

.status-summary__badge--done {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.status-summary__badge--cancelled {
  background: var(--gray-bg);
  color: var(--text-tertiary);
}

.status-summary__meal {
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
}

.status-summary__title {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 16rpx;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.3;
}

.status-summary__time {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 6rpx;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

/* 三阶段进度条 */
.status-steps {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 22rpx;
  padding-top: 18rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.status-step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.status-step__dot {
  position: relative;
  z-index: 2;
  width: 18rpx;
  height: 18rpx;
  border: 3rpx solid var(--border);
  border-radius: 50%;
  background: var(--card);
}

.status-step--done .status-step__dot {
  border-color: var(--accent);
  background: var(--accent);
}

.status-step--current .status-step__dot {
  border-color: var(--primary);
  background: var(--primary);
  box-shadow: 0 0 0 6rpx var(--primary-bg);
}

.status-step__label {
  color: var(--text-tertiary);
  font-size: 21rpx;
  font-weight: 500;
}

.status-step--done .status-step__label {
  color: var(--accent-strong);
  font-weight: 600;
}

.status-step--current .status-step__label {
  color: var(--primary-strong);
  font-weight: 700;
}

.status-step__line {
  position: absolute;
  top: 11rpx;
  left: 56%;
  width: 88%;
  height: 2rpx;
  background: var(--border-soft);
}

.status-step--done .status-step__line {
  background: var(--accent);
}

/* 内容区块 */
.detail-section {
  position: relative;
  overflow: hidden;
  padding: 24rpx;
  border: 1rpx solid var(--border-soft);
}

.detail-section--compact {
  padding: 22rpx 24rpx;
}

.section-heading {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.section-heading__title-group {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.section-heading__title {
  display: block;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.section-heading__meta {
  display: block;
  margin-top: 2rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.section-heading__pending {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.order-items {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.order-item {
  padding: 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.order-item__main {
  display: flex;
  align-items: center;
  gap: 16rpx;
  border-radius: 14rpx;
  transition: opacity 140ms ease;
}

.order-item__main--pressed {
  opacity: 0.78;
}

.order-item__image-wrap {
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.order-item__image {
  width: 100%;
  height: 100%;
}

.order-item__image-empty {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
}

.order-item__content {
  min-width: 0;
  flex: 1;
}

.order-item__name-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.order-item__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-item__link-arrow {
  flex-shrink: 0;
  opacity: 0.55;
}

.order-item__pricing {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.order-item__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 26rpx;
  font-weight: 700;
}

.item-review {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  margin-top: 14rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.item-review__record {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 12rpx;
}

.item-review__photo {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  border-radius: 12rpx;
  background: var(--paper-warm);
}

.item-review__photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.item-review__copy {
  min-width: 0;
  flex: 1;
}

.item-review__meta {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.item-review__state {
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-size: 19rpx;
  font-weight: 600;
}

.item-review__rating {
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.item-review__note {
  display: block;
  margin-top: 6rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-review__note--muted {
  color: var(--text-tertiary);
}

.item-review__empty-copy {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.item-review__action {
  display: flex;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 20rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.item-review__action--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

.items-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 36rpx 0;
  color: var(--text-tertiary);
  font-size: 23rpx;
}

.order-note {
  position: relative;
  z-index: 2;
  display: block;
  padding: 16rpx 18rpx;
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.55;
}

.order-info {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.order-info__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.order-info__id-wrap {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.order-info__value {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 22rpx;
}

.order-info__value--id {
  max-width: 340rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-info__copy {
  flex-shrink: 0;
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
}

.amount-summary {
  position: relative;
  overflow: hidden;
  padding: 24rpx;
  border: 1rpx solid var(--border-soft);
}

.amount-summary__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.amount-summary__num {
  color: var(--text);
  font-family: var(--font-num);
  font-weight: 600;
}

.amount-summary__row--total {
  margin-top: 14rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.amount-summary__total {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
}

/* 底部常驻操作栏 */
.order-dock {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 18rpx 28rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--border-soft);
  background: var(--surface);
  backdrop-filter: blur(14rpx);
  -webkit-backdrop-filter: blur(14rpx);
  box-shadow: var(--shadow-lg);
}

.order-dock__btn {
  display: flex;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border-radius: var(--radius-pill);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
}

.order-dock__btn--primary {
  flex: 2;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.order-dock__btn--secondary {
  flex: 1;
  border: 1rpx solid var(--border);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.order-dock__btn--danger {
  flex: 1;
  border: 1rpx solid var(--border-soft);
  background: var(--danger-bg);
  color: var(--danger);
}

.order-dock__btn[disabled] {
  opacity: 0.52;
  box-shadow: none;
}

.order-kitchen-bar {
  display: flex;
  gap: 14rpx;
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.order-kitchen-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 16rpx 14rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.2;
}

.order-kitchen-btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  box-shadow: var(--cta-shadow);
}
</style>
