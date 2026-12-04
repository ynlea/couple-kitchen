<template>
  <page-shell
    show-back
    back-title="订单详情"
    :back-fallback-url="ORDERS_ROUTE"
  >
    <view v-if="pageState === 'loading'" class="order-state">
      <line-icon name="file" size="88rpx" />
      <text class="order-state__title">订单详情加载中</text>
      <text class="order-state__desc">正在整理这次点餐记录</text>
    </view>

    <view v-else-if="pageState === 'unavailable'" class="order-state">
      <line-icon name="info" size="88rpx" />
      <text class="order-state__title">这份订单暂时无法查看</text>
      <text class="order-state__desc">订单可能已失效，或当前账号没有查看权限</text>
    </view>

    <view v-else-if="pageState === 'retryable'" class="order-state">
      <line-icon name="info" size="88rpx" />
      <text class="order-state__title">订单加载失败</text>
      <text class="order-state__desc">{{ loadError || '网络似乎开了小差，请稍后重试' }}</text>
      <button class="order-state__action" @tap="retryLoad">重新加载</button>
    </view>

    <view v-else-if="order" class="order-detail" :class="{ 'order-detail--with-action': showContinueAction }">
      <view v-if="refreshError" class="refresh-notice">
        <view class="refresh-notice__copy">
          <line-icon name="info" size="34rpx" />
          <text>最新信息同步失败，当前展示上次加载结果</text>
        </view>
        <button class="refresh-notice__action" @tap="retryLoad">重试</button>
      </view>

      <view class="status-summary journal-card">
        <line-icon class="status-summary__flower" name="deco-petal" size="46rpx" />
        <view class="status-summary__top">
          <view class="status-summary__badge" :class="`status-summary__badge--${order.status}`">
            <line-icon :name="statusIcon" size="36rpx" />
            <text>{{ ORDER_STATUS_LABELS[order.status] }}</text>
          </view>
          <text class="status-summary__meal">{{ mealLabel }}</text>
        </view>
        <text class="status-summary__title">{{ statusTitle }}</text>
        <text class="status-summary__time">{{ formatOrderDateTime(order.submittedAt) }} 提交</text>
      </view>

      <view class="detail-section">
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="deco-dish" size="34rpx" />
            <view>
            <text class="section-heading__title">本次菜品</text>
            <text class="section-heading__meta">共 {{ totalQuantity }} 份</text>
            </view>
          </view>
          <text v-if="order.status === 'done' && pendingReviewCount > 0" class="section-heading__pending">
            {{ pendingReviewCount }} 道待评价
          </text>
        </view>

        <view v-if="order.items.length > 0" class="order-items">
          <view v-for="item in order.items" :key="item.id" class="order-item">
            <view class="order-item__main">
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
                  <line-icon name="hot-dish" size="48rpx" />
                </view>
              </view>

              <view class="order-item__content">
                <text class="order-item__name">{{ item.name }}</text>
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
                  <line-icon name="photo-frame" size="38rpx" />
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
                <line-icon name="note" size="32rpx" />
                <text>{{ getEmptyReviewText() }}</text>
              </view>

              <button
                v-if="order.status === 'done'"
                class="item-review__action"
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
      </view>

      <view v-if="order.note" class="detail-section detail-section--compact">
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="note" size="34rpx" />
            <text class="section-heading__title">订单备注</text>
          </view>
        </view>
        <text class="order-note">{{ order.note }}</text>
      </view>

      <view class="detail-section detail-section--compact">
        <view class="section-heading">
          <view class="section-heading__title-group">
            <line-icon name="file" size="34rpx" />
            <text class="section-heading__title">订单信息</text>
          </view>
        </view>
        <view class="order-info">
          <view class="order-info__row">
            <text>订单号</text>
            <text class="order-info__value order-info__value--id" selectable>{{ order.id }}</text>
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

      <view class="amount-summary journal-card">
        <view class="washi-strip" />
        <view class="petal-corner" />
        <view class="amount-summary__row">
          <text>菜品份数</text>
          <text>{{ totalQuantity }} 份</text>
        </view>
        <view class="amount-summary__row amount-summary__row--total">
          <text>订单金额</text>
          <text>{{ formatAmount(order.totalPrice) }}</text>
        </view>
      </view>
    </view>

    <template v-if="order && showContinueAction" #floating>
      <view class="continue-action">
        <view class="continue-action__copy">
          <text class="continue-action__title">还剩 {{ pendingReviewCount }} 道菜</text>
          <text class="continue-action__desc">慢慢记下这顿饭的感受</text>
        </view>
        <button class="continue-action__button" @tap="openNextPendingReview">
          <line-icon name="heart" size="32rpx" />
          继续评价（{{ pendingReviewCount }}）
        </button>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, onUnmounted, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import { ORDER_STATUS_LABELS } from '../../constants/orders'
import { buildOrderReviewRoute, ORDERS_ROUTE } from '../../constants/navigation'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { useAuthStore } from '../../stores/auth'
import { useOrderStore } from '../../stores/orders'
import type { RuntimeOrder, RuntimeOrderItem } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import {
  formatOrderDateTime,
  getOrderMealLabel,
  getOrderTotalQuantity,
  getPendingReviewItemCount
} from '../../utils/order-view'

type PageState = 'loading' | 'ready' | 'retryable' | 'unavailable'

const orderStore = useOrderStore()
const authStore = useAuthStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const orderId = getOrderIdFromRoute()
const order = ref<RuntimeOrder | null>(null)
const pageState = ref<PageState>(orderId ? 'loading' : 'unavailable')
const loadError = ref('')
const refreshError = ref('')
let requestVersion = 0
let activeRequest: Promise<void> | null = null

const totalQuantity = computed(() => order.value ? getOrderTotalQuantity(order.value) : 0)
const mealLabel = computed(() => order.value ? getOrderMealLabel(order.value) : '')
const pendingReviewCount = computed(() => order.value ? getPendingReviewItemCount(order.value) : 0)
const firstPendingReviewItem = computed(() => {
  return order.value?.items.find(item => item.review == null) ?? null
})
const showContinueAction = computed(() => {
  return order.value?.status === 'done' && pendingReviewCount.value > 0
})
const statusTitle = computed(() => {
  if (!order.value) return ''
  if (order.value.status === 'pending') return '这份心意正在等待接单'
  if (order.value.status === 'cooking') return '厨房正在认真准备'
  if (order.value.status === 'done') return pendingReviewCount.value > 0 ? '这一餐已完成，等你记录感受' : '这一餐和评价都已记录好'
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

function openItemReview (orderItemId: string) {
  if (!order.value || order.value.status !== 'done') return
  Taro.navigateTo({ url: buildOrderReviewRoute(order.value.id, orderItemId) })
}

function openNextPendingReview () {
  if (!firstPendingReviewItem.value) return
  openItemReview(firstPendingReviewItem.value.id)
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
.order-detail {
  min-height: 100%;
  padding: 24rpx 24rpx calc(44rpx + env(safe-area-inset-bottom));
  color: var(--text);
}

.order-detail--with-action {
  padding-bottom: calc(190rpx + env(safe-area-inset-bottom));
}

.order-state {
  display: flex;
  min-height: 72vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  padding: 80rpx 54rpx;
  color: var(--text-muted);
  text-align: center;
}

.order-state__title,
.order-state__desc {
  display: block;
}

.order-state__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.order-state__desc {
  max-width: 560rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
}

.order-state__action {
  min-width: 176rpx;
  min-height: 72rpx;
  margin-top: 12rpx;
  padding: 0 30rpx;
  border: 2rpx solid var(--primary);
  border-radius: 8rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 25rpx;
  line-height: 68rpx;
}

.refresh-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 18rpx;
  padding: 18rpx 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 6rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 22rpx;
}

.refresh-notice__copy {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
}

.refresh-notice__action {
  flex-shrink: 0;
  min-height: 58rpx;
  padding: 0 18rpx;
  border: 0;
  background: transparent;
  color: var(--primary-strong);
  font-size: 23rpx;
  line-height: 58rpx;
}

.status-summary,
.detail-section,
.amount-summary {
  border: 2rpx solid var(--border);
  border-radius: 8rpx;
  background: var(--paper);
}

.status-summary {
  padding: 26rpx;
}

.status-summary__top,
.section-heading,
.order-item__main,
.item-review,
.item-review__record,
.item-review__meta,
.order-info__row,
.amount-summary__row,
.continue-action {
  display: flex;
  align-items: center;
}

.status-summary__top,
.section-heading,
.order-info__row,
.amount-summary__row {
  justify-content: space-between;
}

.status-summary__top {
  gap: 18rpx;
}

.status-summary__badge {
  display: inline-flex;
  min-height: 52rpx;
  align-items: center;
  gap: 8rpx;
  padding: 0 14rpx;
  border: 2rpx solid var(--border);
  border-radius: 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.status-summary__badge--done {
  border-color: var(--green);
  background: var(--green-bg);
  color: var(--accent-strong);
}

.status-summary__badge--cooking {
  border-color: var(--primary-light);
  background: var(--paper-warm);
}

.status-summary__badge--cancelled {
  opacity: 0.72;
}

.status-summary__meal {
  min-width: 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 24rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-summary__title,
.status-summary__time {
  display: block;
}

.status-summary__title {
  margin-top: 26rpx;
  font-size: 32rpx;
  font-weight: 800;
  line-height: 1.4;
}

.status-summary__time {
  margin-top: 10rpx;
  color: var(--text-muted);
  font-size: 22rpx;
}

.detail-section,
.amount-summary {
  margin-top: 20rpx;
}

.detail-section {
  padding: 26rpx;
}

.detail-section--compact {
  padding-bottom: 24rpx;
}

.section-heading {
  gap: 20rpx;
}

.section-heading__title,
.section-heading__meta {
  display: block;
}

.section-heading__title {
  font-size: 29rpx;
  font-weight: 800;
}

.section-heading__meta {
  margin-top: 5rpx;
  color: var(--text-muted);
  font-size: 21rpx;
}

.section-heading__pending {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 22rpx;
}

.order-items {
  margin-top: 20rpx;
  border-top: 2rpx solid var(--border);
}

.order-item {
  padding: 24rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.order-item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.order-item__main {
  align-items: flex-start;
  gap: 16rpx;
}

.order-item__image-wrap,
.order-item__image,
.order-item__image-empty {
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
  border-radius: 7rpx;
}

.order-item__image-wrap {
  overflow: hidden;
  background: var(--gray-bg);
}

.order-item__image-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.order-item__content {
  min-width: 0;
  flex: 1;
}

.order-item__name {
  display: -webkit-box;
  overflow: hidden;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.order-item__pricing {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx 16rpx;
  margin-top: 10rpx;
  color: var(--text-muted);
  font-size: 21rpx;
}

.order-item__amount {
  max-width: 150rpx;
  flex-shrink: 0;
  color: var(--text-secondary);
  font-size: 23rpx;
  text-align: right;
}

.item-review {
  min-height: 76rpx;
  align-items: stretch;
  gap: 14rpx;
  margin-top: 18rpx;
  padding: 14rpx;
  border-left: 4rpx solid var(--green);
  border-radius: 4rpx;
  background: var(--green-bg);
}

.item-review--empty {
  align-items: center;
  border-left-color: var(--border-strong);
  background: var(--gray-bg);
}

.item-review__record,
.item-review__empty-copy {
  min-width: 0;
  flex: 1;
}

.item-review__record {
  gap: 14rpx;
}

.item-review__photo {
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  border-radius: 5rpx;
}

.item-review__photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--gray-bg);
  color: var(--text-muted);
}

.item-review__copy {
  min-width: 0;
  flex: 1;
}

.item-review__meta {
  flex-wrap: wrap;
  gap: 8rpx 12rpx;
}

.item-review__state {
  color: var(--accent-strong);
  font-size: 22rpx;
  font-weight: 700;
}

.item-review__rating {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.item-review__note {
  display: -webkit-box;
  margin-top: 7rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.item-review__note--muted {
  color: var(--text-muted);
}

.item-review__empty-copy {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--text-muted);
  font-size: 21rpx;
}

.item-review__action {
  align-self: center;
  flex-shrink: 0;
  min-height: 62rpx;
  padding: 0 18rpx;
  border: 2rpx solid var(--primary);
  border-radius: 6rpx;
  background: var(--paper);
  color: var(--primary-strong);
  font-size: 22rpx;
  line-height: 58rpx;
}

.items-empty {
  display: flex;
  min-height: 220rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  color: var(--text-muted);
  font-size: 23rpx;
}

.order-note {
  display: block;
  margin-top: 18rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  line-height: 1.7;
  word-break: break-word;
}

.order-info {
  margin-top: 16rpx;
}

.order-info__row {
  align-items: flex-start;
  gap: 28rpx;
  padding: 14rpx 0;
  color: var(--text-muted);
  font-size: 22rpx;
}

.order-info__value {
  min-width: 0;
  color: var(--text-secondary);
  text-align: right;
}

.order-info__value--id {
  max-width: 72%;
  word-break: break-all;
}

.amount-summary {
  padding: 22rpx 26rpx;
}

.amount-summary__row {
  padding: 8rpx 0;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.amount-summary__row--total {
  margin-top: 10rpx;
  padding-top: 18rpx;
  border-top: 2rpx solid var(--border);
  color: var(--text);
  font-size: 29rpx;
  font-weight: 800;
}

.continue-action {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  min-height: 126rpx;
  justify-content: space-between;
  gap: 22rpx;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid var(--border);
  background: var(--surface);
  box-shadow: 0 -8rpx 28rpx var(--ink-shadow);
}

.continue-action__copy {
  min-width: 0;
  flex: 1;
}

.continue-action__title,
.continue-action__desc {
  display: block;
}

.continue-action__title {
  font-size: 25rpx;
  font-weight: 700;
}

.continue-action__desc {
  margin-top: 5rpx;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.continue-action__button {
  min-width: 250rpx;
  height: 76rpx;
  flex-shrink: 0;
  padding: 0 28rpx;
  border: 0;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 76rpx;
  box-shadow: var(--cta-shadow);
}

/* Keep the detail page in the same loose journal language as menu/profile. */
.order-detail {
  padding: 18rpx 28rpx calc(54rpx + env(safe-area-inset-bottom));
}

.order-detail.order-detail--with-action {
  padding-bottom: calc(220rpx + env(safe-area-inset-bottom));
}

.status-summary {
  position: relative;
  overflow: hidden;
  padding: 30rpx 28rpx;
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow);
}

.status-summary__top,
.status-summary__title,
.status-summary__time {
  position: relative;
  z-index: 2;
}

.status-summary__time {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
}

.status-summary__flower {
  position: absolute;
  top: 22rpx;
  right: 24rpx;
  z-index: 1;
  opacity: 0.7;
  pointer-events: none;
}

.status-summary__badge {
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
}

.detail-section {
  margin-top: 22rpx;
  padding: 26rpx 4rpx 6rpx;
  border: 0;
  border-top: 2rpx dashed var(--border-soft);
  border-radius: 0;
  background: transparent;
}

.detail-section:first-of-type {
  border-top: 0;
}

.section-heading__title-group {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
}

.section-heading__title-group > view {
  min-width: 0;
}

.section-heading__pending {
  padding: 6rpx 16rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
}

.order-items {
  margin-top: 16rpx;
  border-top: 2rpx dashed var(--border-soft);
}

.order-item {
  padding: 24rpx 2rpx;
  border-bottom: 2rpx dashed var(--border-soft);
}

.order-item__name {
  font-weight: 600;
}

.order-item__amount {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
}

.order-item__image-wrap,
.order-item__image,
.order-item__image-empty {
  border-radius: 16rpx;
}

.order-item__image-wrap {
  border: 0;
  box-shadow: none;
  background: var(--paper-warm);
}

.item-review {
  padding: 16rpx 18rpx;
  border: 0;
  border-left: 6rpx solid var(--green);
  border-radius: 16rpx;
  background: var(--green-bg);
}

.item-review--empty {
  border-left-color: var(--border-strong);
  background: var(--paper-warm);
}

.item-review__photo {
  border-radius: 12rpx;
}

.item-review__action {
  border: 2rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: none;
  font-weight: 600;
}

.order-note {
  margin-top: 14rpx;
  padding: 20rpx 22rpx;
  border-left: 6rpx solid var(--primary-light);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.order-info__row {
  border-bottom: 2rpx dashed var(--border-soft);
}

.order-info__row:last-child {
  border-bottom: 0;
}

.amount-summary {
  position: relative;
  overflow: hidden;
  margin-top: 28rpx;
  padding: 26rpx 28rpx;
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}

.amount-summary__row {
  position: relative;
  z-index: 2;
}

.amount-summary__row--total {
  border-top-style: dashed;
  border-top-color: var(--border-soft);
  font-family: var(--font-num);
  font-weight: 600;
}

.continue-action {
  border-top-color: var(--border-soft);
  background: var(--surface);
  box-shadow: 0 -6rpx 24rpx var(--ink-shadow);
}

.continue-action__title {
  font-weight: 600;
}

.continue-action__button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

@media (max-width: 340px) {
  .order-item__image-wrap,
  .order-item__image,
  .order-item__image-empty {
    width: 94rpx;
    height: 94rpx;
  }

  .continue-action__copy {
    display: none;
  }

  .continue-action__button {
    width: 100%;
  }
}
</style>
