<template>
  <page-shell
    show-back
    intercept-back
    :back-title="editingItem ? `${editingItem.name}评价` : '评价菜品'"
    :back-fallback-url="orderId ? buildOrderDetailRoute(orderId) : ORDERS_ROUTE"
    @back="requestPageBack"
  >
    <view class="order-review-page" :class="{ 'order-review-page--with-action': Boolean(editingItem && draft && order?.status === 'done') }">
      <view v-if="isLoading" class="review-state journal-card">
        <view class="washi-strip" />
        <line-icon name="deco-rating" size="76rpx" />
        <text class="review-state__title">正在打开菜品评价</text>
        <text class="review-state__desc">稍等一下，正在找这道菜的记录</text>
      </view>

      <view v-else-if="terminalError" class="review-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="76rpx" />
        <text class="review-state__title">订单暂时无法查看</text>
        <text class="review-state__desc">{{ terminalError }}</text>
        <button class="review-state__action" @tap="leavePage">返回订单</button>
      </view>

      <view v-else-if="loadError" class="review-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="76rpx" />
        <text class="review-state__title">订单加载失败</text>
        <text class="review-state__desc">网络似乎不太稳定，请稍后重试</text>
        <button class="review-state__action" :disabled="isLoading" @tap="loadOrder">重新加载</button>
      </view>

      <view v-else-if="order && order.status !== 'done'" class="review-state journal-card">
        <view class="washi-strip" />
        <line-icon name="clock" size="76rpx" />
        <text class="review-state__title">这份订单暂不可评价</text>
        <text class="review-state__desc">订单完成后，就可以为每道菜留下记录</text>
        <button class="review-state__action" @tap="leavePage">查看订单详情</button>
      </view>

      <template v-else-if="order && editingItem && draft">
        <view class="review-editor">
          <!-- 当前菜品信息卡 -->
          <view class="review-editor__dish journal-card">
            <view class="washi-strip" />
            <view class="petal-corner" />
            <image
              v-if="shouldShowItemImage(editingItem)"
              class="review-editor__dish-image"
              :src="getItemImageSrc(editingItem)"
              mode="aspectFill"
              @error="markImageFailed(getItemImageKey(editingItem))"
            />
            <view v-else class="review-editor__dish-image review-editor__dish-image--empty">
              <line-icon name="hot-dish" size="46rpx" />
            </view>

            <view class="review-editor__dish-copy">
              <text class="review-editor__dish-name">{{ editingItem.name }}</text>
              <text class="review-editor__dish-meta">
                {{ editingItem.quantity }} 份 · {{ editingItem.review ? '修改评价' : '新增评价' }}
              </text>
            </view>

            <text v-if="remainingPendingCount > 1" class="review-editor__progress">
              余 {{ remainingPendingCount }} 道
            </text>
          </view>

          <!-- 实拍照片 -->
          <view class="review-card journal-card">
            <view class="washi-strip" />
            <view class="review-card__head">
              <view class="review-section__head">
                <line-icon name="photo-frame" size="34rpx" />
                <text class="review-section__label">实拍照片（选填）</text>
              </view>
              <button
                v-if="draft.photoPreviewUrl && !isBusy"
                class="review-photo-clear"
                @tap="clearPhoto"
              >
                清除照片
              </button>
            </view>

            <view class="review-photo-stage">
              <image
                v-if="draft.photoPreviewUrl && !hasImageFailed(getDraftPhotoKey())"
                class="review-photo__image"
                :src="getDisplayImageUrl(draft.photoPreviewUrl)"
                mode="aspectFill"
                @tap="previewDraftPhoto"
                @error="markImageFailed(getDraftPhotoKey())"
              />
              <button
                v-else
                class="review-photo__empty"
                :disabled="isBusy"
                @tap="choosePhoto"
              >
                <line-icon :name="draft.photoPreviewUrl ? 'info' : 'plus'" size="44rpx" />
                <text>{{ draft.photoPreviewUrl ? '照片暂时无法显示，点此替换' : '拍一张或从相册添加实拍图' }}</text>
              </button>

              <button
                v-if="draft.photoPreviewUrl"
                class="review-photo__replace"
                :disabled="isBusy"
                @tap="choosePhoto"
              >
                <line-icon name="edit" size="24rpx" />
                <text>替换照片</text>
              </button>
            </view>
          </view>

          <!-- 味道感受 -->
          <view class="review-card journal-card">
            <view class="washi-strip" />
            <view class="review-section__head">
              <line-icon name="deco-rating" size="36rpx" />
              <text class="review-section__label">这道菜怎么样</text>
            </view>
            <view class="review-ratings" role="radiogroup" aria-label="菜品评价">
              <button
                v-for="option in ratingOptions"
                :key="option.value"
                class="review-rating"
                :class="[`review-rating--${option.value}`, { 'review-rating--active': draft.rating === option.value }]"
                hover-class="review-btn--pressed"
                :disabled="isBusy"
                :aria-checked="draft.rating === option.value"
                role="radio"
                @tap="setRating(option.value)"
              >
                <line-icon class="review-rating__icon" :name="getRatingIcon(option.value)" size="48rpx" />
                <text class="review-rating__label">{{ option.label }}</text>
                <text class="review-rating__hint">{{ option.hint }}</text>
              </button>
            </view>
          </view>

          <!-- 快捷口味标签 + 文字备注 -->
          <view class="review-card journal-card">
            <view class="washi-strip" />
            <view class="review-note-head">
              <view class="review-section__head">
                <line-icon name="note" size="34rpx" />
                <text class="review-section__label">留一句下次提醒</text>
              </view>
              <text class="review-note-count">{{ draft.note.length }}/80</text>
            </view>

            <view class="review-quick-tags">
              <button
                v-for="tag in QUICK_FLAVOR_TAGS"
                :key="tag"
                class="review-quick-tag"
                :class="{ 'review-quick-tag--active': hasQuickTag(tag) }"
                hover-class="review-btn--pressed"
                :disabled="isBusy"
                @tap="toggleQuickTag(tag)"
              >
                {{ tag }}
              </button>
            </view>

            <textarea
              :value="draft.note"
              class="review-note"
              :disabled="isBusy"
              maxlength="80"
              placeholder="比如少一点盐，或者下次还想吃"
              @input="updateNote"
            />
          </view>

          <view v-if="saveError" class="review-save-error">
            <line-icon name="info" size="28rpx" />
            <text>{{ saveError }}</text>
          </view>
        </view>
      </template>
    </view>

    <!-- 底部常驻保存栏（多道待评时支持连贯评下一道） -->
    <template v-if="editingItem && draft && order?.status === 'done'" #floating>
      <view class="review-action">
        <button
          v-if="nextPendingItem"
          class="review-action__secondary"
          hover-class="review-btn--pressed"
          :disabled="isBusy"
          @tap="saveReview(false)"
        >
          保存返回
        </button>
        <button
          class="review-action__button"
          :class="{ 'review-action__button--disabled': isBusy }"
          hover-class="review-btn--pressed"
          :disabled="isBusy"
          :aria-disabled="isBusy"
          @tap="saveReview(Boolean(nextPendingItem))"
        >
          <text>{{ submitButtonLabel }}</text>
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
import { DISH_REVIEW_RATING_OPTIONS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import { buildOrderDetailRoute, ORDERS_ROUTE } from '../../constants/navigation'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { useAuthStore } from '../../stores/auth'
import { useDishReviewStore } from '../../stores/dish-reviews'
import { useOrderStore } from '../../stores/orders'
import { useThemeStore } from '../../stores/theme'
import type { DishReview, DishReviewRating } from '../../types/dish-review'
import type { RuntimeOrder, RuntimeOrderItem } from '../../types/order'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { pickAndCropImages } from '../../utils/image-picker'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import { replaceAppRoute } from '../../utils/navigation'

interface OrderReviewDraft {
  orderItemId: string
  photoPreviewUrl: string
  photoObjectKey: string | null
  photoChanged: boolean
  rating: DishReviewRating | null
  note: string
  dirty: boolean
}

interface TextareaInputEvent {
  detail?: {
    value?: string
  }
}

const QUICK_FLAVOR_TAGS = [
  '下次还点',
  '火候正好',
  '超级下饭',
  '稍微咸了',
  '少放点辣',
  '少放点油'
] as const

const routeParams = Taro.getCurrentInstance().router?.params
const orderId = parseOrderId(routeParams?.orderId)
const currentOrderItemId = ref(parseOrderId(routeParams?.orderItemId))

const authStore = useAuthStore()
const orderStore = useOrderStore()
const reviewStore = useDishReviewStore()
const themeStore = useThemeStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const ratingOptions = DISH_REVIEW_RATING_OPTIONS

const order = ref<RuntimeOrder | null>(null)
const draft = ref<OrderReviewDraft | null>(null)
const isLoading = ref(Boolean(orderId && currentOrderItemId.value))
const isUploading = ref(false)
const isSaving = ref(false)
const terminalError = ref('')
const loadError = ref('')
const saveError = ref('')
let requestVersion = 0

const editingItem = computed(() => {
  return order.value?.items.find(item => item.id === currentOrderItemId.value) ?? null
})
const remainingPendingCount = computed(() => {
  if (!order.value) return 0
  return order.value.items.filter(item => item.review == null).length
})
const nextPendingItem = computed(() => {
  if (!order.value) return null
  return order.value.items.find(item => item.id !== currentOrderItemId.value && item.review == null) ?? null
})
const isBusy = computed(() => isUploading.value || isSaving.value)
const submitButtonLabel = computed(() => {
  if (isUploading.value) return '照片上传中…'
  if (isSaving.value) return '评价保存中…'
  if (nextPendingItem.value) return '保存并评下一道'
  return editingItem.value?.review ? '更新评价' : '保存评价'
})

void initializePage()

async function initializePage () {
  if (!orderId || !currentOrderItemId.value) {
    terminalError.value = '订单或菜品参数无效'
    isLoading.value = false
    return
  }

  try {
    const allowed = await ensureMainPageAccess()
    if (!allowed) return
    await loadOrder()
  } catch {
    loadError.value = '访问状态校验失败'
    isLoading.value = false
  }
}

async function loadOrder () {
  const version = ++requestVersion
  isLoading.value = true
  terminalError.value = ''
  loadError.value = ''

  try {
    const loadedOrder = await orderStore.loadOrder(orderId)
    if (version !== requestVersion) return
    order.value = loadedOrder
    if (loadedOrder.status !== 'done') {
      draft.value = null
      return
    }

    const targetItem = loadedOrder.items.find(item => item.id === currentOrderItemId.value)
    if (!targetItem) {
      order.value = null
      draft.value = null
      terminalError.value = '菜品不存在或已无法访问'
      return
    }
    draft.value = createDraft(targetItem, targetItem.review ?? null)
  } catch (error) {
    if (version !== requestVersion) return
    if (error instanceof ApiError && error.statusCode === 401) {
      authStore.clearSession()
      await ensureMainPageAccess()
      return
    }
    if (error instanceof ApiError && [400, 403, 404].includes(error.statusCode)) {
      terminalError.value = '订单不存在或已无法访问'
    } else {
      loadError.value = error instanceof Error ? error.message : '订单加载失败'
    }
  } finally {
    if (version === requestVersion) isLoading.value = false
  }
}

function parseOrderId (value: unknown) {
  const normalized = typeof value === 'string' ? value.trim() : ''
  return /^[a-z0-9][a-z0-9_-]{7,127}$/i.test(normalized) ? normalized : ''
}

function createDraft (item: RuntimeOrderItem, review: DishReview | null): OrderReviewDraft {
  return {
    orderItemId: item.id,
    photoPreviewUrl: review?.photoUrl ?? '',
    photoObjectKey: review?.photoObjectKey ?? null,
    photoChanged: false,
    rating: review?.rating ?? null,
    note: review?.note ?? '',
    dirty: false
  }
}

async function choosePhoto () {
  if (!draft.value || isBusy.value) return
  triggerLightHaptic()

  try {
    const paths = await pickAndCropImages({
      count: 1,
      cropScale: '4:3',
      sizeType: ['compressed'],
      sourceType: ['album', 'camera']
    })
    const filePath = paths[0]
    if (!filePath || !draft.value) return

    draft.value.photoPreviewUrl = filePath
    draft.value.photoObjectKey = null
    draft.value.photoChanged = true
    draft.value.dirty = true
    saveError.value = ''
  } catch {
    // 用户取消选图时保持当前草稿不变
  }
}

function clearPhoto () {
  if (!draft.value || isBusy.value) return
  triggerLightHaptic()
  draft.value.photoPreviewUrl = ''
  draft.value.photoObjectKey = null
  draft.value.photoChanged = true
  draft.value.dirty = true
}

function previewDraftPhoto () {
  if (!draft.value?.photoPreviewUrl) return
  const src = getDisplayImageUrl(draft.value.photoPreviewUrl)
  if (!src) return
  Taro.previewImage({ current: src, urls: [src] })
}

function setRating (rating: DishReviewRating) {
  if (!draft.value || isBusy.value) return
  triggerLightHaptic()
  draft.value.rating = rating
  draft.value.dirty = true
  saveError.value = ''
}

function getRatingIcon (rating: DishReviewRating): IconName {
  if (rating === 'like') return 'heart'
  if (rating === 'normal') return 'star'
  return 'edit'
}

function hasQuickTag (tag: string) {
  return Boolean(draft.value?.note.includes(tag))
}

function toggleQuickTag (tag: string) {
  if (!draft.value || isBusy.value) return
  triggerLightHaptic()
  const current = draft.value.note.trim()
  if (current.includes(tag)) {
    const cleaned = current
      .replace(new RegExp(`(、\\s*)?${tag}|${tag}(\\s*、)?`, 'g'), '')
      .replace(/^、+|、+$/g, '')
      .trim()
    draft.value.note = cleaned
  } else {
    const next = current ? `${current}、${tag}` : tag
    draft.value.note = next.slice(0, 80)
  }
  draft.value.dirty = true
  saveError.value = ''
}

function updateNote (event: TextareaInputEvent) {
  if (!draft.value || isBusy.value) return
  draft.value.note = event.detail?.value ?? ''
  draft.value.dirty = true
  saveError.value = ''
}

async function saveReview (advanceToNext: boolean) {
  const currentOrder = order.value
  const item = editingItem.value
  const currentDraft = draft.value
  if (!currentOrder || !item || !currentDraft || isBusy.value) return

  if (currentOrder.status !== 'done') {
    saveError.value = '订单状态已变化，暂时不能保存评价'
    return
  }

  if (!currentDraft.photoPreviewUrl && !currentDraft.photoObjectKey && !currentDraft.rating && !currentDraft.note.trim()) {
    saveError.value = '至少添加照片、选择评价或写一句提醒'
    return
  }

  if (item.review && !currentDraft.dirty) {
    if (advanceToNext && nextPendingItem.value) {
      moveToOrderItem(nextPendingItem.value)
      return
    }
    leavePage()
    return
  }

  saveError.value = ''
  isSaving.value = true
  try {
    const latestOrder = await orderStore.loadOrder(orderId)
    order.value = latestOrder
    if (latestOrder.status !== 'done') {
      saveError.value = ''
      return
    }

    const latestItem = latestOrder.items.find(orderItem => orderItem.id === currentDraft.orderItemId)
    if (!latestItem) {
      order.value = null
      draft.value = null
      terminalError.value = '菜品不存在或已无法访问'
      return
    }

    if (currentDraft.photoChanged && currentDraft.photoPreviewUrl) {
      isUploading.value = true
      const uploaded = await reviewStore.uploadPhoto(currentDraft.photoPreviewUrl)
      currentDraft.photoObjectKey = uploaded.objectKey
      currentDraft.photoChanged = false
      isUploading.value = false
    }

    const saved = await reviewStore.saveReview({
      orderItemId: latestItem.id,
      photoObjectKey: currentDraft.photoObjectKey,
      rating: currentDraft.rating,
      note: currentDraft.note
    })
    if (!saved) {
      saveError.value = '至少记录一点内容后再保存'
      return
    }

    orderStore.applyDishReview(saved)
    const updatedOrder: RuntimeOrder = {
      ...latestOrder,
      items: latestOrder.items.map(orderItem => orderItem.id === latestItem.id
        ? { ...orderItem, review: saved }
        : orderItem)
    }
    order.value = updatedOrder
    triggerMediumHaptic()

    const upcoming = updatedOrder.items.find(orderItem => orderItem.id !== latestItem.id && orderItem.review == null)
    if (advanceToNext && upcoming) {
      Taro.showToast({ title: '已保存，继续评下一道', icon: 'success' })
      moveToOrderItem(upcoming)
      return
    }

    draft.value = null
    Taro.showToast({ title: '评价已保存', icon: 'success' })
    leavePage()
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) {
      authStore.clearSession()
      await ensureMainPageAccess()
      return
    }
    if (error instanceof ApiError && [403, 404].includes(error.statusCode)) {
      order.value = null
      draft.value = null
      terminalError.value = '订单或菜品不存在，或当前账号无法访问'
      return
    }
    saveError.value = error instanceof ApiError && error.statusCode === 400
      ? '评价内容暂时无法保存，请检查后重试'
      : '评价保存失败，请稍后重试'
  } finally {
    isUploading.value = false
    isSaving.value = false
  }
}

function moveToOrderItem (nextItem: RuntimeOrderItem) {
  currentOrderItemId.value = nextItem.id
  draft.value = createDraft(nextItem, nextItem.review ?? null)
  saveError.value = ''
}

async function requestPageBack () {
  if (isBusy.value) return
  if (draft.value?.dirty) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存评价？',
      content: '离开后，这道菜尚未保存的内容会丢失。',
      confirmText: '放弃并返回',
      confirmColor: themeStore.chrome.confirm,
      cancelText: '继续编辑'
    })
    if (!confirm) return
  }
  leavePage()
}

function leavePage () {
  if (Taro.getCurrentPages().length > 1) {
    Taro.navigateBack()
    return
  }
  void replaceAppRoute(orderId ? buildOrderDetailRoute(orderId) : ORDERS_ROUTE)
}

function getItemImageKey (item: RuntimeOrderItem) {
  return getImageCacheKey('order-review-item', orderId, item.id, item.imageUrl)
}

function getItemImageSrc (item: RuntimeOrderItem) {
  return getDisplayImageUrl(item.imageUrl, getItemImageKey(item))
}

function shouldShowItemImage (item: RuntimeOrderItem) {
  return Boolean(item.imageUrl) && !hasImageFailed(getItemImageKey(item))
}

function getDraftPhotoKey () {
  return getImageCacheKey('order-review-draft', orderId, draft.value?.orderItemId, draft.value?.photoPreviewUrl)
}
</script>

<style lang="scss">
.order-review-page {
  min-height: 100%;
  padding: 16rpx 28rpx calc(50rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: var(--bg);
}

.order-review-page--with-action {
  padding-bottom: calc(176rpx + env(safe-area-inset-bottom));
}

.review-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  margin-top: 24rpx;
  padding: 68rpx 32rpx 54rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.review-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.review-state__desc {
  max-width: 480rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.review-state__action {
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
}

.review-state__action::after,
.review-photo-clear::after,
.review-photo__empty::after,
.review-photo__replace::after,
.review-rating::after,
.review-quick-tag::after,
.review-action__secondary::after,
.review-action__button::after {
  border: 0;
}

.review-btn--pressed {
  transform: scale(0.96);
  opacity: 0.92;
}

.review-editor {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.review-editor__dish {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  overflow: hidden;
  padding: 22rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
}

.review-editor__dish-image {
  position: relative;
  z-index: 2;
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper-warm);
}

.review-editor__dish-image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.review-editor__dish-copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.review-editor__dish-name {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-editor__dish-meta {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.review-editor__progress {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.review-card {
  position: relative;
  overflow: hidden;
  padding: 24rpx;
  border: 1rpx solid var(--border-soft);
}

.review-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.review-section__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.review-section__label {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.review-photo-clear {
  height: 46rpx;
  margin: 0;
  padding: 0 16rpx;
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 46rpx;
}

.review-photo-stage {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 360rpx;
  overflow: hidden;
  border: 1rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--paper);
}

.review-photo__image {
  width: 100%;
  height: 100%;
}

.review-photo__empty {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  margin: 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.4;
}

.review-photo__replace {
  position: absolute;
  right: 16rpx;
  bottom: 16rpx;
  display: flex;
  height: 54rpx;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 0 20rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.review-ratings {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}

.review-rating {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 20rpx 10rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
  line-height: 1.3;
  text-align: center;
}

.review-rating--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  box-shadow: var(--card-shadow-sm);
}

.review-rating__label {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.review-rating--active .review-rating__label {
  color: var(--primary-strong);
}

.review-rating__hint {
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.review-note-head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.review-note-count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

.review-quick-tags {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.review-quick-tag {
  display: flex;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 500;
  line-height: 1;
}

.review-quick-tag--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.review-note {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 150rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  box-sizing: border-box;
  color: var(--text);
  font-size: 25rpx;
  line-height: 1.5;
}

.review-save-error {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 14rpx 18rpx;
  border-radius: 16rpx;
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 600;
}

.review-action {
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

.review-action__secondary {
  display: flex;
  height: 82rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
}

.review-action__button {
  display: flex;
  height: 82rpx;
  flex: 2;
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

.review-action__button--disabled {
  opacity: 0.56;
  box-shadow: none;
}
</style>
