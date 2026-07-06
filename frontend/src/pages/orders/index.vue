<template>
  <page-shell current-tab="orders">
      <view class="page-header">
        <text class="page-header__title">我的订单</text>
        <text class="page-header__badge">云端订单 · {{ orderStore.runtimeOrders.length }}</text>
      </view>

    <view v-if="latestOrder" class="active-order">
      <view class="active-order__head">
        <text class="active-order__id">订单 <text class="active-order__id-value">{{ latestOrder.id }}</text></text>
        <view class="active-order__status-row">
          <text class="active-order__status">{{ statusLabel[latestOrder.status] }}</text>
          <button class="active-order__cancel" @tap="confirmCancelOrder(latestOrder.id)">取消订单</button>
        </view>
      </view>

      <view class="progress-track">
        <view class="progress-step">
          <view class="progress-step__dot" :class="getStepDotClass('pending')">✓</view>
          <text class="progress-step__label" :class="getStepLabelClass('pending')">已提交</text>
        </view>
        <view class="progress-line" :class="{ 'progress-line--done': latestOrder.status !== 'pending' }" />
        <view class="progress-step">
          <view class="progress-step__dot" :class="getStepDotClass('cooking')">✓</view>
          <text class="progress-step__label" :class="getStepLabelClass('cooking')">制作中</text>
        </view>
        <view class="progress-line" :class="{ 'progress-line--done': latestOrder.status === 'done' }" />
        <view class="progress-step">
          <view class="progress-step__dot" :class="getStepDotClass('done')">✓</view>
          <text class="progress-step__label" :class="getStepLabelClass('done')">完成</text>
        </view>
      </view>

      <view class="active-order__body">
        <view v-for="item in latestOrder.items" :key="item.id" class="dish-row">
          <text>{{ item.name }}</text>
          <text class="dish-row__qty">x {{ item.quantity }}</text>
        </view>
        <view class="dish-row dish-row--summary">
          <text>共 {{ totalDishCount }} 道菜</text>
          <text>约 ¥{{ latestOrder.totalPrice }}</text>
        </view>
        <view v-if="latestOrder.note" class="order-note">
          <line-icon name="note" size="28rpx" />
          <text>备注：{{ latestOrder.note }}</text>
        </view>
      </view>

      <view class="active-order__footer">
        <view class="active-order__time">
          <line-icon name="clock" size="28rpx" />
          <text>{{ latestOrder.submittedAt }} 提交</text>
        </view>
        <text class="active-order__remind">{{ latestOrder.mealLabel }}</text>
      </view>
    </view>

    <view v-else class="orders-empty">
      <line-icon name="file" size="72rpx" />
      <text class="orders-empty__title">还没有进行中的订单</text>
      <text class="orders-empty__desc">从菜单提交后，这里会显示最新进度</text>
    </view>

    <section-card title="历史订单" :extra="`共 ${historyOrders.length} 单`" />

    <view
      v-for="order in historyOrders"
      :key="order.id"
      class="history-card"
      @tap="openHistoryOrder(order)"
    >
      <view class="history-card__preview">
        <image
          v-if="shouldShowOrderPreviewImage(order)"
          :key="getOrderPreviewImageKey(order)"
          class="history-card__image"
          :src="getOrderPreviewImageSrc(order)"
          mode="aspectFill"
          @error="markImageFailed(getOrderPreviewImageKey(order))"
        />
        <view v-else class="history-card__image history-card__image--empty">
          <line-icon name="file" size="38rpx" />
        </view>
        <view class="history-card__date">
          <text class="history-card__day">{{ order.day }}</text>
          <text class="history-card__month">{{ order.month }}</text>
        </view>
      </view>
      <view class="history-card__info">
        <text class="history-card__summary">{{ order.summary }}</text>
        <text class="history-card__meta">{{ order.meta }}</text>
        <text v-if="order.reviewable" class="history-card__review">
          菜品记录 {{ getReviewProgressText(order.sourceOrder) }}
        </text>
      </view>
      <text class="history-card__status" :class="`history-card__status--${order.status}`">
        {{ order.status === 'done' ? '已完成' : '已取消' }}
      </text>
      <line-icon class="history-card__arrow" name="arrow-right" size="28rpx" />
    </view>

    <view v-if="selectedHistoryOrder" class="history-detail-mask" @tap="closeHistoryOrder">
      <view class="history-detail" @tap.stop>
        <button class="history-detail__close" @tap="closeHistoryOrder" aria-label="关闭">
          <line-icon name="close" size="30rpx" />
        </button>
        <image
          v-if="shouldShowOrderPreviewImage(selectedHistoryOrder)"
          :key="getOrderPreviewImageKey(selectedHistoryOrder)"
          class="history-detail__hero"
          :src="getOrderPreviewImageSrc(selectedHistoryOrder)"
          mode="aspectFill"
          @error="markImageFailed(getOrderPreviewImageKey(selectedHistoryOrder))"
        />
        <view v-else class="history-detail__hero history-detail__hero--empty">
          <line-icon name="file" size="64rpx" />
        </view>
        <view class="history-detail__content">
          <view class="history-detail__head">
            <view>
              <text class="history-detail__title">订单详情</text>
              <text class="history-detail__id">{{ selectedHistoryOrder.id }}</text>
            </view>
          </view>

          <view class="history-detail__meta">
            <text class="history-card__status" :class="`history-card__status--${selectedHistoryOrder.status}`">
              {{ selectedHistoryOrder.status === 'done' ? '已完成' : '已取消' }}
            </text>
            <text>{{ selectedHistoryOrder.mealLabel }}</text>
            <text>{{ selectedHistoryOrder.submittedAt }}</text>
            <text v-if="selectedHistoryOrder.reviewable">菜品记录 {{ getReviewProgressText(selectedHistoryOrder.sourceOrder) }}</text>
          </view>

          <view v-if="selectedHistoryOrder.reviewable" class="history-detail__review-callout">
            <view>
              <text class="history-detail__review-title">记录这顿菜</text>
              <text class="history-detail__review-desc">给每道菜单独留照片和评价</text>
            </view>
            <button class="history-detail__review-btn" @tap="openReviewPanel">
              记录菜品
            </button>
          </view>
          <view v-else-if="selectedHistoryOrder.status === 'cancelled'" class="history-detail__review-disabled">
            已取消订单不记录菜品
          </view>

          <view v-if="selectedHistoryOrder.items.length > 0" class="history-detail__items">
            <view v-for="item in selectedHistoryOrder.items" :key="item.id" class="history-detail__item">
              <image
                v-if="shouldShowOrderItemImage(selectedHistoryOrder, item)"
                :key="getOrderItemImageKey(selectedHistoryOrder, item)"
                class="history-detail__thumb"
                :src="getOrderItemImageSrc(selectedHistoryOrder, item)"
                mode="aspectFill"
                @error="markImageFailed(getOrderItemImageKey(selectedHistoryOrder, item))"
              />
              <view v-else class="history-detail__thumb history-detail__thumb--empty">
                <line-icon name="file" size="30rpx" />
              </view>
              <view class="history-detail__item-main">
                <text class="history-detail__name">{{ item.name }}</text>
                <view
                  v-if="getOrderItemReview(selectedHistoryOrder.id, item.id)"
                  class="history-detail__review"
                >
                  <image
                    v-if="shouldShowOrderItemReviewPhoto(selectedHistoryOrder.id, item.id)"
                    :key="getOrderItemReviewPhotoKey(selectedHistoryOrder.id, item.id)"
                    class="history-detail__review-photo"
                    :src="getOrderItemReviewPhotoSrc(selectedHistoryOrder.id, item.id)"
                    mode="aspectFill"
                    @error="markImageFailed(getOrderItemReviewPhotoKey(selectedHistoryOrder.id, item.id))"
                    @tap.stop="previewOrderItemReviewPhoto(selectedHistoryOrder.id, item.id)"
                  />
                  <view
                    v-else-if="getOrderItemReview(selectedHistoryOrder.id, item.id)?.photoUrl"
                    class="history-detail__review-photo history-detail__review-photo--empty"
                    @tap.stop="previewOrderItemReviewPhoto(selectedHistoryOrder.id, item.id)"
                  >
                    <line-icon name="note" size="30rpx" />
                  </view>
                  <view class="history-detail__review-copy">
                    <text
                      v-if="getOrderItemReview(selectedHistoryOrder.id, item.id)?.rating"
                      class="history-detail__review-rating"
                    >
                      {{ getReviewRatingLabel(selectedHistoryOrder.id, item.id) }}
                    </text>
                    <text
                      v-if="getOrderItemReview(selectedHistoryOrder.id, item.id)?.note"
                      class="history-detail__review-note"
                    >
                      {{ getOrderItemReview(selectedHistoryOrder.id, item.id)?.note }}
                    </text>
                  </view>
                </view>
              </view>
              <text class="history-detail__qty">x {{ item.quantity }}</text>
            </view>
          </view>
          <view v-else class="history-detail__summary">
            <text>{{ selectedHistoryOrder.summary }}</text>
            <text>{{ selectedHistoryOrder.meta }}</text>
          </view>

          <view class="history-detail__footer">
            <text>共 {{ selectedHistoryOrder.totalCount }} 道菜</text>
            <text v-if="selectedHistoryOrder.totalPrice > 0">约 ¥{{ selectedHistoryOrder.totalPrice }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="isReviewPanelOpen && reviewOrder" class="review-mask" @tap="closeReviewPanel">
      <view class="review-panel" @tap.stop>
        <button class="review-panel__close" @tap="closeReviewPanel" aria-label="关闭">
          <line-icon name="close" size="30rpx" />
        </button>
        <view class="review-panel__head">
          <text class="review-panel__title">记录这顿菜</text>
          <text class="review-panel__desc">已记录 {{ dishReviewStore.getReviewedCountForOrder(reviewOrder) }}/{{ reviewOrder.items.length }}</text>
        </view>

        <view v-if="!editingReviewItem" class="review-list">
          <view
            v-for="item in reviewOrder.items"
            :key="item.id"
            class="review-card"
            @tap="openReviewEditor(item)"
          >
            <image
              v-if="shouldShowReviewListItemImage(item)"
              :key="getReviewListItemImageKey(item)"
              class="review-card__image"
              :src="getReviewListItemImageSrc(item)"
              mode="aspectFill"
              @error="markImageFailed(getReviewListItemImageKey(item))"
            />
            <view v-else class="review-card__image review-card__image--empty">
              <line-icon name="file" size="34rpx" />
            </view>
            <view class="review-card__body">
              <text class="review-card__name">{{ item.name }}</text>
              <text class="review-card__meta">x {{ item.quantity }}</text>
              <text class="review-card__state" :class="{ 'review-card__state--done': Boolean(getOrderItemReview(reviewOrder.id, item.id)) }">
                {{ getOrderItemReview(reviewOrder.id, item.id) ? '已记录' : '未记录' }}
              </text>
            </view>
            <line-icon name="arrow-right" size="28rpx" />
          </view>
        </view>

        <view v-else class="review-editor">
          <button class="review-editor__back" @tap="closeReviewEditor">
            <line-icon name="arrow-left" size="28rpx" />
            <text>返回列表</text>
          </button>
          <view class="review-editor__dish">
            <image
              v-if="shouldShowReviewListItemImage(editingReviewItem)"
              :key="getReviewListItemImageKey(editingReviewItem)"
              class="review-editor__dish-image"
              :src="getReviewListItemImageSrc(editingReviewItem)"
              mode="aspectFill"
              @error="markImageFailed(getReviewListItemImageKey(editingReviewItem))"
            />
            <view v-else class="review-editor__dish-image review-editor__dish-image--empty">
              <line-icon name="file" size="40rpx" />
            </view>
            <view>
              <text class="review-editor__dish-name">{{ editingReviewItem.name }}</text>
              <text class="review-editor__dish-meta">x {{ editingReviewItem.quantity }}</text>
            </view>
          </view>

          <button class="review-photo" @tap="chooseReviewPhoto">
            <image v-if="reviewPhotoPath" class="review-photo__image" :src="reviewPhotoPath" mode="aspectFill" />
            <view v-else class="review-photo__empty">
              <line-icon name="plus" size="38rpx" />
              <text>添加照片</text>
            </view>
          </button>

          <view class="review-ratings">
            <button
              v-for="option in ratingOptions"
              :key="option.value"
              class="review-rating"
              :class="{ 'review-rating--active': reviewRating === option.value }"
              @tap="reviewRating = option.value"
            >
              <text class="review-rating__label">{{ option.label }}</text>
              <text class="review-rating__hint">{{ option.hint }}</text>
            </button>
          </view>

          <textarea
            v-model="reviewNote"
            class="review-note-input"
            maxlength="80"
            placeholder="写一句下次要记住的小提示"
          />

          <button
            class="review-save"
            :class="{ 'review-save--disabled': isSavingReview }"
            @tap="saveDishReview"
          >
            {{ isSavingReview ? '保存中' : '保存记录' }}
          </button>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import SectionCard from '../../components/section-card/index.vue'
import { DISH_REVIEW_RATING_LABELS, DISH_REVIEW_RATING_OPTIONS } from '../../constants/dish-reviews'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { menuCategories } from '../../mock/menu'
import { useDishReviewStore } from '../../stores/dish-reviews'
import { useOrderStore } from '../../stores/orders'
import type { DishReviewRating } from '../../types/dish-review'
import type { HistoryOrder, KitchenStatus, RuntimeOrder, RuntimeOrderItem, RuntimeOrderStatus } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'

interface HistoryOrderView extends HistoryOrder {
  previewImageUrl: string
  items: RuntimeOrderItem[]
  totalCount: number
  totalPrice: number
  submittedAt: string
  mealLabel: string
  sourceOrder?: RuntimeOrder
  reviewable: boolean
}

const orderStore = useOrderStore()
const dishReviewStore = useDishReviewStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const fallbackPreviewImage = menuCategories[0]?.dishes[0]?.imageUrl ?? ''
const ratingOptions = DISH_REVIEW_RATING_OPTIONS
const ratingLabels = DISH_REVIEW_RATING_LABELS
const statusLabel: Record<RuntimeOrderStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成',
  cancelled: '已取消'
}
const statusRank: Record<KitchenStatus, number> = {
  pending: 0,
  cooking: 1,
  done: 2
}

const latestOrder = computed(() => orderStore.latestOrder)
const historyOrders = computed(() => orderStore.completedOrders.map(toHistoryOrder))
const selectedHistoryOrder = ref<HistoryOrderView | null>(null)
const isReviewPanelOpen = ref(false)
const editingReviewItem = ref<RuntimeOrderItem | null>(null)
const reviewPhotoPath = ref('')
const reviewPhotoObjectKey = ref('')
const isReviewPhotoChanged = ref(false)
const isSavingReview = ref(false)
const reviewRating = ref<DishReviewRating | null>(null)
const reviewNote = ref('')
const totalDishCount = computed(() => {
  return latestOrder.value?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0
})
const reviewOrder = computed(() => selectedHistoryOrder.value?.sourceOrder ?? null)

useDidShow(() => {
  void loadOrders()
})

function toHistoryOrder (order: RuntimeOrder): HistoryOrderView {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const dateParts = parseOrderDate(order.createdAt)

  return {
    id: order.id,
    day: dateParts.day,
    month: dateParts.month,
    summary: order.items.map(item => `${item.name} x ${item.quantity}`).join('、'),
    meta: `${itemCount} 道菜 · ${order.mealLabel} · ${order.submittedAt}`,
    status: order.status === 'cancelled' ? 'cancelled' : 'done',
    previewImageUrl: order.items[0]?.imageUrl ?? getPreviewImageBySummary(order.items[0]?.name ?? ''),
    items: order.items,
    totalCount: itemCount,
    totalPrice: order.totalPrice,
    submittedAt: `${order.submittedAt} 提交`,
    mealLabel: order.mealLabel,
    sourceOrder: order,
    reviewable: order.status === 'done'
  }
}

function getPreviewImageBySummary (summary: string) {
  const dishes = menuCategories.flatMap(category => category.dishes)
  return dishes.find(dish => summary.includes(dish.name))?.imageUrl ?? fallbackPreviewImage
}

function getOrderPreviewImageKey (order: HistoryOrderView) {
  return getImageCacheKey('history-order', order.id, order.previewImageUrl)
}

function getOrderPreviewImageSrc (order: HistoryOrderView) {
  return getDisplayImageUrl(order.previewImageUrl, order.id)
}

function shouldShowOrderPreviewImage (order: HistoryOrderView) {
  return Boolean(order.previewImageUrl) && !hasImageFailed(getOrderPreviewImageKey(order))
}

function getOrderItemImageUrl (order: HistoryOrderView, item: RuntimeOrderItem) {
  return item.imageUrl || order.previewImageUrl
}

function getOrderItemImageKey (order: HistoryOrderView, item: RuntimeOrderItem) {
  return getImageCacheKey('history-order-item', order.id, item.id, getOrderItemImageUrl(order, item))
}

function getOrderItemImageSrc (order: HistoryOrderView, item: RuntimeOrderItem) {
  return getDisplayImageUrl(getOrderItemImageUrl(order, item), getOrderItemImageKey(order, item))
}

function shouldShowOrderItemImage (order: HistoryOrderView, item: RuntimeOrderItem) {
  return Boolean(getOrderItemImageUrl(order, item)) && !hasImageFailed(getOrderItemImageKey(order, item))
}

function getReviewListItemImageUrl (item: RuntimeOrderItem) {
  return item.imageUrl || selectedHistoryOrder.value?.previewImageUrl || fallbackPreviewImage
}

function getReviewListItemImageKey (item: RuntimeOrderItem) {
  return getImageCacheKey('review-list-item', selectedHistoryOrder.value?.id, item.id, getReviewListItemImageUrl(item))
}

function getReviewListItemImageSrc (item: RuntimeOrderItem) {
  return getDisplayImageUrl(getReviewListItemImageUrl(item), getReviewListItemImageKey(item))
}

function shouldShowReviewListItemImage (item: RuntimeOrderItem) {
  return Boolean(getReviewListItemImageUrl(item)) && !hasImageFailed(getReviewListItemImageKey(item))
}

function parseOrderDate (createdAt: string) {
  const date = new Date(createdAt)

  if (Number.isNaN(date.getTime())) {
    return {
      day: '今',
      month: '今天'
    }
  }

  return {
    day: String(date.getDate()),
    month: `${date.getMonth() + 1}月`
  }
}

async function loadOrders () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await orderStore.loadOrders()
  } catch {
    Taro.showToast({
      title: '订单加载失败',
      icon: 'none'
    })
  }
}

function getStepDotClass (step: KitchenStatus) {
  if (!latestOrder.value) return ''
  const status = latestOrder.value.status
  if (status === 'cancelled') return ''
  if (status === step) return 'progress-step__dot--active'
  if (statusRank[status] > statusRank[step]) return 'progress-step__dot--done'
  return ''
}

function getStepLabelClass (step: KitchenStatus) {
  if (!latestOrder.value) return ''
  const status = latestOrder.value.status
  if (status === 'cancelled') return ''
  if (status === step) return 'progress-step__label--active'
  if (statusRank[status] > statusRank[step]) return 'progress-step__label--done'
  return ''
}

function confirmCancelOrder (orderId: string) {
  Taro.showModal({
    title: '取消订单',
    content: '确定取消这份进行中的订单吗？',
    confirmText: '取消订单',
    confirmColor: '#f07fa8',
    cancelText: '再想想'
  }).then(async ({ confirm }) => {
    if (!confirm) return

    try {
      await orderStore.cancelOrder(orderId)
      Taro.showToast({
        title: '已取消订单',
        icon: 'none'
      })
    } catch {
      Taro.showToast({
        title: '取消失败',
        icon: 'none'
      })
    }
  })
}

function openHistoryOrder (order: HistoryOrderView) {
  selectedHistoryOrder.value = order
}

function closeHistoryOrder () {
  selectedHistoryOrder.value = null
  closeReviewPanel()
}

function getReviewProgressText (order?: RuntimeOrder) {
  if (!order) return '0/0'
  return `${dishReviewStore.getReviewedCountForOrder(order)}/${order.items.length}`
}

function getOrderItemReview (orderId: string, orderItemId: string) {
  return dishReviewStore.getReviewForOrderItem(orderId, orderItemId)
}

function getOrderItemReviewPhotoKey (orderId: string, orderItemId: string) {
  const review = getOrderItemReview(orderId, orderItemId)
  return getImageCacheKey('order-item-review', review?.id, review?.photoUrl, review?.updatedAt)
}

function getOrderItemReviewPhotoSrc (orderId: string, orderItemId: string) {
  const review = getOrderItemReview(orderId, orderItemId)
  return getDisplayImageUrl(review?.photoUrl, review?.updatedAt || review?.id)
}

function shouldShowOrderItemReviewPhoto (orderId: string, orderItemId: string) {
  const review = getOrderItemReview(orderId, orderItemId)
  return Boolean(review?.photoUrl) && !hasImageFailed(getOrderItemReviewPhotoKey(orderId, orderItemId))
}

function getReviewRatingLabel (orderId: string, orderItemId: string) {
  const rating = getOrderItemReview(orderId, orderItemId)?.rating
  return rating ? ratingLabels[rating] : ''
}

function openReviewPanel () {
  if (!selectedHistoryOrder.value?.reviewable) return
  isReviewPanelOpen.value = true
}

function closeReviewPanel () {
  isReviewPanelOpen.value = false
  closeReviewEditor()
}

function openReviewEditor (item: RuntimeOrderItem) {
  const order = reviewOrder.value
  if (!order) return

  const existing = dishReviewStore.getReviewForOrderItem(order.id, item.id)
  editingReviewItem.value = item
  reviewPhotoPath.value = existing?.photoUrl ?? ''
  reviewPhotoObjectKey.value = existing?.photoObjectKey ?? ''
  isReviewPhotoChanged.value = false
  reviewRating.value = existing?.rating ?? null
  reviewNote.value = existing?.note ?? ''
}

function closeReviewEditor () {
  editingReviewItem.value = null
  reviewPhotoPath.value = ''
  reviewPhotoObjectKey.value = ''
  isReviewPhotoChanged.value = false
  reviewRating.value = null
  reviewNote.value = ''
}

function chooseReviewPhoto () {
  Taro.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera']
  }).then(result => {
    const tempFilePath = result.tempFilePaths[0]
    if (!tempFilePath) return

    reviewPhotoPath.value = tempFilePath
    reviewPhotoObjectKey.value = ''
    isReviewPhotoChanged.value = true
  })
}

async function saveDishReview () {
  const order = reviewOrder.value
  const item = editingReviewItem.value
  if (!order || !item || isSavingReview.value) return

  if (!reviewPhotoPath.value && !reviewPhotoObjectKey.value && !reviewRating.value && !reviewNote.value.trim()) {
    Taro.showToast({
      title: '至少记录一点内容',
      icon: 'none'
    })
    return
  }

  isSavingReview.value = true
  try {
    let photoObjectKey = reviewPhotoObjectKey.value || undefined

    if (isReviewPhotoChanged.value && reviewPhotoPath.value) {
      const uploadedPhoto = await dishReviewStore.uploadPhoto(reviewPhotoPath.value)
      photoObjectKey = uploadedPhoto.objectKey
    }

    const review = await dishReviewStore.saveReview({
      orderItemId: item.id,
      photoObjectKey,
      rating: reviewRating.value,
      note: reviewNote.value
    })

    if (!review) return

    orderStore.applyDishReview(review)
    refreshSelectedHistoryOrder(review.orderId)
    Taro.showToast({
      title: '已记录这道菜',
      icon: 'success'
    })
    closeReviewEditor()
  } catch {
    Taro.showToast({
      title: '保存失败',
      icon: 'none'
    })
  } finally {
    isSavingReview.value = false
  }
}

function refreshSelectedHistoryOrder (orderId: string) {
  const updatedOrder = orderStore.runtimeOrders.find(order => order.id === orderId)
  if (!updatedOrder) return
  selectedHistoryOrder.value = toHistoryOrder(updatedOrder)
}

function previewOrderItemReviewPhoto (orderId: string, orderItemId: string) {
  const review = dishReviewStore.getReviewForOrderItem(orderId, orderItemId)
  if (!review?.photoUrl) return

  const urls = dishReviewStore.getReviewsForOrder(orderId)
    .map(item => item.photoUrl)
    .filter((photoUrl): photoUrl is string => Boolean(photoUrl))

  Taro.previewImage({
    current: review.photoUrl,
    urls: urls.length > 0 ? urls : [review.photoUrl]
  })
}
</script>

<style lang="scss">
.page-header {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10rpx 32rpx 26rpx;
}

.page-header::after {
  content: '';
  position: absolute;
  left: 28rpx;
  bottom: 2rpx;
  width: 132rpx;
  height: 34rpx;
  border-top: 4rpx dashed rgba(223, 111, 145, 0.32);
  border-radius: 50%;
  box-shadow: 24rpx 8rpx 0 -8rpx rgba(247, 168, 189, 0.5);
  opacity: 0.72;
  pointer-events: none;
}

.page-header__title {
  font-size: 40rpx;
  font-weight: 700;
  color: var(--text);
}

.page-header__badge {
  padding: 8rpx 20rpx;
  border: 3rpx solid var(--border);
  border-radius: 999rpx;
  background: rgba(255, 253, 249, 0.8);
  font-size: 22rpx;
  color: var(--text-secondary);
}

.active-order {
  position: relative;
  margin: 0 32rpx 36rpx;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
}

.active-order::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 42rpx 42rpx 14rpx;
  box-shadow: 6rpx 6rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.active-order::after {
  content: '';
  position: absolute;
  right: 18rpx;
  bottom: 16rpx;
  width: 106rpx;
  height: 82rpx;
  border: 3rpx solid rgba(223, 111, 145, 0.14);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  transform: rotate(-7deg);
  opacity: 0.34;
  pointer-events: none;
}

.active-order__head,
.progress-track,
.active-order__body,
.active-order__footer {
  position: relative;
  z-index: 1;
}

.active-order__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
  padding: 28rpx 32rpx 16rpx;
}

.active-order__id {
  font-size: 24rpx;
  color: var(--text-secondary);
}

.active-order__id-value {
  color: var(--text);
  font-weight: 500;
}

.active-order__status {
  padding: 6rpx 20rpx;
  border: 3rpx solid var(--primary);
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.active-order__status-row {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
}

.active-order__cancel {
  padding: 8rpx 18rpx;
  border: 3rpx solid var(--border);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text-muted);
  font-size: 22rpx;
  font-family: var(--font-body);
}

.progress-track {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 24rpx 20rpx 16rpx;
}

.progress-step {
  display: flex;
  width: 112rpx;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.progress-step__dot {
  width: 56rpx;
  height: 56rpx;
  border: 4rpx solid var(--border);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--gray);
  color: #fff;
  box-shadow: 0 0 0 4rpx var(--card), 0 4rpx 12rpx rgba(240, 150, 180, 0.1);
  font-size: 24rpx;
  font-weight: 700;
}

.progress-step__dot--done {
  background: var(--green);
  border-color: var(--green);
}

.progress-step__dot--active {
  background: var(--primary);
  border-color: var(--primary);
  box-shadow: 0 0 0 8rpx var(--primary-bg), 0 4rpx 12rpx rgba(240, 150, 180, 0.15);
}

.progress-step__label {
  font-size: 20rpx;
  color: var(--text-muted);
}

.progress-step__label--done {
  color: var(--green);
  font-weight: 600;
}

.progress-step__label--active {
  color: var(--primary);
  font-weight: 600;
}

.progress-line {
  width: 64rpx;
  height: 0;
  margin-top: 24rpx;
  border-top: 5rpx dashed var(--border);
}

.progress-line--done {
  border-top-color: var(--primary);
}

.active-order__body {
  padding: 12rpx 32rpx 24rpx;
}

.dish-row {
  display: flex;
  justify-content: space-between;
  padding: 6rpx 0;
  font-size: 26rpx;
  color: var(--text);
}

.dish-row__qty {
  color: var(--text-secondary);
}

.dish-row--summary {
  margin-top: 8rpx;
  font-weight: 600;
  color: var(--primary);
}

.order-note {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 12rpx;
  padding: 16rpx 20rpx;
  border: 3rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--gray-bg);
  font-size: 22rpx;
  color: var(--text-secondary);
}

.active-order__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 32rpx 28rpx;
  border-top: 2rpx solid var(--border);
  font-size: 22rpx;
  color: var(--text-muted);
}

.active-order__time {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.active-order__remind {
  color: var(--primary);
  font-weight: 500;
}

.orders-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  margin: 0 32rpx 36rpx;
  padding: 64rpx 32rpx;
  border: 4rpx solid var(--border);
  border-radius: 16rpx 40rpx 40rpx 16rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
  color: var(--text-muted);
  text-align: center;
}

.orders-empty__title {
  color: var(--text-secondary);
  font-size: 28rpx;
  font-weight: 600;
}

.orders-empty__desc {
  font-size: 22rpx;
}

.history-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 0 32rpx 20rpx;
  padding: 20rpx 24rpx;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
}

.history-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.history-card__preview {
  position: relative;
  z-index: 2;
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
}

.history-card__image {
  width: 112rpx;
  height: 112rpx;
  border: 3rpx solid var(--border);
  border-radius: 12rpx 28rpx 28rpx 12rpx;
  background: var(--gray-bg);
}

.history-card__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.history-card__date {
  position: absolute;
  left: 8rpx;
  bottom: 8rpx;
  min-width: 58rpx;
  padding: 4rpx 8rpx;
  border-radius: 12rpx;
  border: 2rpx solid rgba(241, 214, 221, 0.8);
  background: rgba(255, 253, 249, 0.94);
  text-align: center;
  box-shadow: 0 4rpx 10rpx rgba(80, 45, 58, 0.08);
}

.history-card__day,
.history-card__month,
.history-card__summary,
.history-card__meta {
  display: block;
}

.history-card__day {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--text);
  line-height: 1.2;
}

.history-card__month {
  font-size: 16rpx;
  color: var(--text-secondary);
}

.history-card__info {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.history-card__summary {
  font-size: 26rpx;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-card__meta {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.history-card__review {
  display: block;
  margin-top: 8rpx;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 600;
}

.history-card__status {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  padding: 6rpx 18rpx;
  border: 3rpx solid var(--border);
  border-radius: 999rpx;
  background: rgba(255, 253, 249, 0.78);
  font-size: 20rpx;
  font-weight: 600;
}

.history-card__arrow {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  color: var(--text-muted);
}

.history-card__status--done {
  border-color: rgba(139, 183, 160, 0.72);
  color: var(--accent-strong);
}

.history-card__status--cancelled {
  background: var(--gray-bg);
  color: var(--text-muted);
}

.history-detail-mask {
  position: fixed;
  inset: 0;
  z-index: 520;
  display: flex;
  align-items: flex-end;
  padding: 32rpx 32rpx calc(var(--tab-height) + env(safe-area-inset-bottom) + 24rpx);
  background: rgba(74, 46, 58, 0.22);
}

.history-detail {
  position: relative;
  width: 100%;
  max-height: 78vh;
  overflow: hidden;
  border: 4rpx solid var(--border);
  border-radius: 24rpx 48rpx 24rpx 48rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  box-shadow: var(--shadow-lg);
}

.history-detail::after {
  content: '';
  position: absolute;
  right: 18rpx;
  bottom: 16rpx;
  width: 118rpx;
  height: 86rpx;
  border-radius: 52% 48% 58% 42%;
  background:
    radial-gradient(circle at 32% 46%, rgba(247, 168, 189, 0.42) 0 14rpx, transparent 15rpx),
    radial-gradient(circle at 62% 34%, rgba(255, 226, 232, 0.78) 0 16rpx, transparent 17rpx);
  opacity: 0.62;
  pointer-events: none;
}

.history-detail__hero {
  display: block;
  width: 100%;
  height: 260rpx;
  background: var(--gray-bg);
}

.history-detail__hero--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.history-detail__content {
  max-height: calc(78vh - 260rpx);
  overflow-y: auto;
  padding: 28rpx 32rpx 40rpx;
}

.history-detail__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24rpx;
}

.history-detail__title,
.history-detail__id {
  display: block;
}

.history-detail__title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--text);
}

.history-detail__id {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.history-detail__close {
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

.history-detail__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.history-detail__items {
  margin-top: 24rpx;
}

.history-detail__item {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 16rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.history-detail__item:last-child {
  border-bottom: none;
}

.history-detail__thumb {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  border: 3rpx solid var(--border);
  border-radius: 10rpx 22rpx 22rpx 10rpx;
  background: var(--gray-bg);
}

.history-detail__thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.history-detail__item-main {
  flex: 1;
  min-width: 0;
}

.history-detail__name {
  display: block;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
}

.history-detail__review {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 10rpx;
  padding: 12rpx;
  border: 3rpx dashed var(--border);
  border-radius: 16rpx;
  background: var(--gray-bg);
}

.history-detail__review-photo {
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--surface);
}

.history-detail__review-photo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.history-detail__review-copy {
  flex: 1;
  min-width: 0;
}

.history-detail__review-rating,
.history-detail__review-note {
  display: block;
}

.history-detail__review-rating {
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
}

.history-detail__review-note {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.35;
}

.history-detail__qty {
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 600;
}

.history-detail__summary {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border: 3rpx dashed var(--border);
  border-radius: 22rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 24rpx;
}

.history-detail__footer {
  display: flex;
  justify-content: space-between;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 3rpx solid var(--border);
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 700;
}

.history-detail__review-callout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border: 4rpx solid var(--border-strong);
  border-radius: 16rpx 34rpx 34rpx 16rpx;
  background: var(--primary-bg);
}

.history-detail__review-title,
.history-detail__review-desc {
  display: block;
}

.history-detail__review-title {
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 700;
}

.history-detail__review-desc {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.history-detail__review-btn {
  display: flex;
  flex-shrink: 0;
  width: 168rpx;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  border: 5rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.history-detail__review-disabled {
  margin-top: 22rpx;
  padding: 18rpx 20rpx;
  border: 3rpx dashed var(--border);
  border-radius: 18rpx;
  background: var(--gray-bg);
  color: var(--text-muted);
  font-size: 22rpx;
}

.review-mask {
  position: fixed;
  inset: 0;
  z-index: 560;
  display: flex;
  align-items: flex-end;
  padding: 32rpx 32rpx calc(var(--tab-height) + env(safe-area-inset-bottom) + 24rpx);
  background: rgba(74, 46, 58, 0.26);
}

.review-panel {
  position: relative;
  width: 100%;
  max-height: 82vh;
  overflow-y: auto;
  padding: 32rpx;
  border: 4rpx solid var(--border);
  border-radius: 24rpx 48rpx 24rpx 48rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  box-shadow: var(--shadow-lg);
}

.review-panel__close {
  position: absolute;
  top: 18rpx;
  right: 18rpx;
  z-index: 2;
  display: flex;
  width: 56rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border: 3rpx solid var(--border);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-secondary);
  box-shadow: 0 8rpx 18rpx rgba(80, 45, 58, 0.12);
}

.review-panel__head {
  padding-right: 72rpx;
}

.review-panel__title,
.review-panel__desc {
  display: block;
}

.review-panel__title {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
}

.review-panel__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.review-list {
  margin-top: 24rpx;
}

.review-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
  padding: 18rpx;
  border: 3rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.36), transparent 60%),
    var(--gray-bg);
  color: var(--text-muted);
}

.review-card__image {
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  border-radius: 10rpx 24rpx 24rpx 10rpx;
  background: var(--surface);
}

.review-card__image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.review-card__body {
  flex: 1;
  min-width: 0;
}

.review-card__name,
.review-card__meta,
.review-card__state {
  display: block;
}

.review-card__name {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.review-card__meta {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.review-card__state {
  margin-top: 8rpx;
  color: var(--text-muted);
  font-size: 22rpx;
}

.review-card__state--done {
  color: var(--primary);
  font-weight: 700;
}

.review-editor__back {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 24rpx;
  color: var(--primary);
  font-size: 24rpx;
  font-family: var(--font-body);
}

.review-editor__dish {
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-top: 22rpx;
  padding: 18rpx;
  border: 4rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background: var(--gray-bg);
}

.review-editor__dish-image {
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  border-radius: 10rpx 26rpx 26rpx 10rpx;
}

.review-editor__dish-image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface);
  color: var(--text-muted);
}

.review-editor__dish-name,
.review-editor__dish-meta {
  display: block;
}

.review-editor__dish-name {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.review-editor__dish-meta {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.review-photo {
  width: 100%;
  height: 260rpx;
  margin-top: 24rpx;
  overflow: hidden;
  border: 4rpx dashed var(--border-strong);
  border-radius: 18rpx 42rpx 42rpx 18rpx;
  background: var(--gray-bg);
  color: var(--text-muted);
}

.review-photo__image {
  width: 100%;
  height: 100%;
}

.review-photo__empty {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  font-size: 24rpx;
}

.review-ratings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 24rpx;
}

.review-rating {
  min-width: 0;
  padding: 16rpx 10rpx;
  border: 4rpx solid var(--border);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-family: var(--font-body);
}

.review-rating--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.12);
}

.review-rating__label,
.review-rating__hint {
  display: block;
}

.review-rating__label {
  font-size: 24rpx;
  font-weight: 700;
}

.review-rating__hint {
  margin-top: 6rpx;
  font-size: 18rpx;
}

.review-note-input {
  width: 100%;
  min-height: 140rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border: 4rpx solid var(--border);
  border-radius: 18rpx;
  background: var(--gray-bg);
  color: var(--text);
  font-size: 24rpx;
}

.review-save {
  display: flex;
  width: 100%;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  margin-top: 24rpx;
  border: 5rpx solid var(--primary);
  border-radius: 16rpx 30rpx 30rpx 16rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
  font-weight: 700;
  font-family: var(--font-body);
}

.review-save--disabled {
  opacity: 0.62;
}
</style>
