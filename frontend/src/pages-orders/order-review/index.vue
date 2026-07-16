<template>
  <page-shell
    show-back
    intercept-back
    :back-title="editingItem ? `${editingItem.name}评价` : '评价菜品'"
    :back-fallback-url="orderId ? buildOrderDetailRoute(orderId) : ORDERS_ROUTE"
    @back="requestPageBack"
  >
    <view class="order-review-page" :class="{ 'order-review-page--with-action': Boolean(editingItem) }">
      <view v-if="isLoading" class="review-state">
        <line-icon name="deco-rating" size="76rpx" />
        <text class="review-state__title">正在打开菜品评价</text>
        <text class="review-state__desc">稍等一下，正在找这道菜的记录</text>
      </view>

      <view v-else-if="terminalError" class="review-state">
        <line-icon name="info" size="76rpx" />
        <text class="review-state__title">订单暂时无法查看</text>
        <text class="review-state__desc">{{ terminalError }}</text>
        <button class="review-state__action" @tap="leavePage">返回订单</button>
      </view>

      <view v-else-if="loadError" class="review-state">
        <line-icon name="info" size="76rpx" />
        <text class="review-state__title">订单加载失败</text>
        <text class="review-state__desc">网络似乎不太稳定，请稍后重试</text>
        <button class="review-state__action" :disabled="isLoading" @tap="loadOrder">重新加载</button>
      </view>

      <view v-else-if="order && order.status !== 'done'" class="review-state">
        <line-icon name="clock" size="76rpx" />
        <text class="review-state__title">这份订单暂不可评价</text>
        <text class="review-state__desc">订单完成后，就可以为每道菜留下记录</text>
        <button class="review-state__action" @tap="leavePage">查看订单详情</button>
      </view>

      <template v-else-if="order && editingItem && draft">
        <view class="review-editor">
          <line-icon class="review-editor__corner-flower" name="deco-cluster" size="112rpx" />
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
              <line-icon name="file" size="48rpx" />
            </view>
            <view class="review-editor__dish-copy">
              <text class="review-editor__dish-name">{{ editingItem.name }}</text>
              <text class="review-editor__dish-meta">{{ editingItem.quantity }} 份 · {{ editingItem.review ? '修改评价' : '新增评价' }}</text>
            </view>
          </view>

          <view class="review-section">
            <view class="review-section__head">
              <line-icon name="photo-frame" size="38rpx" />
              <text class="review-section__label">实拍照片</text>
            </view>
            <button
              class="review-photo"
              :class="{ 'review-photo--disabled': isBusy }"
              :disabled="isBusy"
              aria-label="选择或替换菜品照片"
              @tap="choosePhoto"
            >
              <image
                v-if="draft.photoPreviewUrl && !hasImageFailed(getDraftPhotoKey())"
                class="review-photo__image"
                :src="getDisplayImageUrl(draft.photoPreviewUrl)"
                mode="aspectFill"
                @error="markImageFailed(getDraftPhotoKey())"
              />
              <view v-else class="review-photo__empty">
                <line-icon :name="draft.photoPreviewUrl ? 'info' : 'plus'" size="42rpx" />
                <text>{{ draft.photoPreviewUrl ? '照片暂时无法显示，点此替换' : '添加一张照片' }}</text>
              </view>
              <view v-if="draft.photoPreviewUrl" class="review-photo__replace">
                <line-icon name="edit" size="28rpx" />
                <text>替换</text>
              </view>
            </button>
          </view>

          <view class="review-section">
            <view class="review-section__head">
              <line-icon name="deco-rating" size="42rpx" />
              <text class="review-section__label">这道菜怎么样</text>
            </view>
            <view class="review-ratings" role="radiogroup" aria-label="菜品评价">
              <button
                v-for="option in ratingOptions"
                :key="option.value"
                class="review-rating"
                :class="[`review-rating--${option.value}`, { 'review-rating--active': draft.rating === option.value }]"
                :disabled="isBusy"
                :aria-checked="draft.rating === option.value"
                role="radio"
                @tap="setRating(option.value)"
              >
                <line-icon class="review-rating__icon" :name="getRatingIcon(option.value)" size="54rpx" />
                <text class="review-rating__label">{{ option.label }}</text>
                <text class="review-rating__hint">{{ option.hint }}</text>
              </button>
            </view>
          </view>

          <view class="review-section">
            <view class="review-note-head">
              <view class="review-section__head">
                <line-icon name="note" size="36rpx" />
                <text class="review-section__label">留一句下次提醒</text>
              </view>
              <text class="review-note-count">{{ draft.note.length }}/80</text>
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
            <line-icon name="info" size="30rpx" />
            <text>{{ saveError }}</text>
          </view>
        </view>
      </template>
    </view>

    <template v-if="editingItem && draft && order?.status === 'done'" #floating>
      <view class="review-action">
        <button
          class="review-action__button"
          :class="{ 'review-action__button--disabled': isBusy }"
          :disabled="isBusy"
          :aria-disabled="isBusy"
          @tap="saveReview"
        >
          <text>{{ isUploading ? '照片上传中' : isSaving ? '评价保存中' : editingItem.review ? '更新评价' : '保存评价' }}</text>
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

const routeParams = Taro.getCurrentInstance().router?.params
const orderId = parseOrderId(routeParams?.orderId)
const orderItemId = parseOrderId(routeParams?.orderItemId)
const authStore = useAuthStore()
const orderStore = useOrderStore()
const reviewStore = useDishReviewStore()
const themeStore = useThemeStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()
const ratingOptions = DISH_REVIEW_RATING_OPTIONS
const order = ref<RuntimeOrder | null>(null)
const draft = ref<OrderReviewDraft | null>(null)
const isLoading = ref(Boolean(orderId && orderItemId))
const isUploading = ref(false)
const isSaving = ref(false)
const terminalError = ref('')
const loadError = ref('')
const saveError = ref('')
let requestVersion = 0

const editingItem = computed(() => {
  return order.value?.items.find(item => item.id === orderItemId) ?? null
})
const isBusy = computed(() => isUploading.value || isSaving.value)

void initializePage()

async function initializePage () {
  if (!orderId || !orderItemId) {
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

    const targetItem = loadedOrder.items.find(item => item.id === orderItemId)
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
    // 用户取消选图时保持当前草稿不变。
  }
}

function setRating (rating: DishReviewRating) {
  if (!draft.value || isBusy.value) return
  draft.value.rating = rating
  draft.value.dirty = true
  saveError.value = ''
}

function getRatingIcon (rating: DishReviewRating): IconName {
  if (rating === 'like') return 'heart'
  if (rating === 'normal') return 'star'
  return 'edit'
}

function updateNote (event: TextareaInputEvent) {
  if (!draft.value || isBusy.value) return
  draft.value.note = event.detail?.value ?? ''
  draft.value.dirty = true
  saveError.value = ''
}

async function saveReview () {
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
    order.value = {
      ...latestOrder,
      items: latestOrder.items.map(orderItem => orderItem.id === latestItem.id
        ? { ...orderItem, review: saved }
        : orderItem)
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
  padding: 12rpx 30rpx calc(50rpx + env(safe-area-inset-bottom));
  background: var(--bg);
}

.order-review-page--with-action {
  padding-bottom: calc(190rpx + env(safe-area-inset-bottom));
}

.review-state {
  display: flex;
  min-height: 620rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: var(--text-muted);
  text-align: center;
}

.review-state--compact {
  min-height: 360rpx;
}

.review-state__title,
.review-state__desc {
  display: block;
}

.review-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.review-state__desc {
  max-width: 500rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
}

.review-state__action {
  min-width: 220rpx;
  margin-top: 14rpx;
  padding: 18rpx 30rpx;
  border: 2rpx solid var(--primary);
  border-radius: 8rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.review-editor__dish-image {
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  border: 2rpx solid var(--border);
  border-radius: 6rpx;
  background: var(--paper-warm);
}

.review-editor__dish-image--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.review-photo::after,
.review-rating::after,
.review-action__button::after,
.review-state__action::after {
  border: 0;
}

.review-editor__dish {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 22rpx 0 28rpx;
  border-bottom: 2rpx solid var(--border);
}

.review-editor__dish-copy {
  min-width: 0;
}

.review-editor__dish-name,
.review-editor__dish-meta {
  display: block;
}

.review-editor__dish-name {
  color: var(--text);
  font-size: 31rpx;
  font-weight: 800;
}

.review-editor__dish-meta {
  margin-top: 7rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.review-section {
  padding: 28rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.review-section__label {
  display: block;
  margin-bottom: 16rpx;
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.review-photo {
  position: relative;
  width: 100%;
  height: 300rpx;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 2rpx dashed var(--border-strong);
  border-radius: 8rpx;
  background: var(--paper-warm);
}

.review-photo--disabled {
  opacity: 0.72;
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
  color: var(--text-secondary);
  font-size: 23rpx;
}

.review-photo__replace {
  position: absolute;
  right: 14rpx;
  bottom: 14rpx;
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 16rpx;
  border-radius: 6rpx;
  background: rgba(255, 255, 255, 0.9);
  color: var(--text);
  font-size: 21rpx;
}

.review-ratings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}

.review-rating {
  display: flex;
  min-width: 0;
  min-height: 112rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 12rpx 8rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx;
  background: var(--card);
  color: var(--text-secondary);
}

.review-rating--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.review-rating__label,
.review-rating__hint {
  display: block;
  max-width: 100%;
  white-space: normal;
}

.review-rating__label {
  font-size: 23rpx;
  font-weight: 700;
}

.review-rating__hint {
  margin-top: 5rpx;
  color: var(--text-muted);
  font-size: 18rpx;
  line-height: 1.35;
}

.review-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.review-note-count {
  margin-bottom: 16rpx;
  color: var(--text-muted);
  font-size: 20rpx;
}

.review-note {
  box-sizing: border-box;
  width: 100%;
  min-height: 190rpx;
  padding: 22rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx;
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.6;
}

.review-save-error {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  margin-top: 22rpx;
  color: var(--accent-strong);
  font-size: 22rpx;
  line-height: 1.5;
}

.review-action {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 18;
  padding: 18rpx 30rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid var(--border);
  background: rgba(255, 249, 250, 0.97);
}

.review-action__button {
  display: flex;
  width: 100%;
  min-height: 88rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 2rpx solid var(--primary);
  border-radius: 8rpx;
  background: var(--primary);
  color: white;
  font-size: 27rpx;
  font-weight: 800;
}

.review-action__button--disabled {
  opacity: 0.7;
}

/* A light scrapbook composition instead of a form made of rigid panels. */
.order-review-page {
  padding: 18rpx 32rpx calc(54rpx + env(safe-area-inset-bottom));
  background: transparent;
}

.review-editor {
  position: relative;
}

.review-editor__corner-flower {
  position: absolute;
  top: 2rpx;
  right: -18rpx;
  z-index: 1;
  opacity: 0.22;
  transform: rotate(9deg);
}

.review-editor__dish {
  position: relative;
  z-index: 2;
  gap: 22rpx;
  margin-top: 10rpx;
  padding: 30rpx 30rpx 28rpx;
  overflow: hidden;
  border-radius: 12rpx 40rpx 34rpx 14rpx;
  box-shadow: 5rpx 6rpx 0 var(--brand-shadow);
}

.review-editor__dish-image {
  width: 116rpx;
  height: 116rpx;
  border-radius: 8rpx 30rpx 26rpx 8rpx;
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
}

.review-editor__dish-name {
  font-size: 34rpx;
}

.review-section {
  padding: 34rpx 2rpx;
  border-bottom: 2rpx dashed var(--border);
}

.review-section__head {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 18rpx;
}

.review-section__head .review-section__label {
  margin-bottom: 0;
}

.review-photo {
  height: 330rpx;
  border: 3rpx dashed var(--border-strong);
  border-radius: 10rpx 36rpx 30rpx 10rpx;
  background: rgba(253, 245, 238, 0.82);
  box-shadow: 4rpx 4rpx 0 var(--brand-shadow);
}

.review-photo__replace {
  border: 2rpx solid var(--border);
  border-radius: 6rpx 18rpx 18rpx 6rpx;
  background: rgba(254, 250, 247, 0.94);
}

.review-ratings {
  gap: 14rpx;
}

.review-rating {
  min-height: 154rpx;
  padding: 16rpx 8rpx 14rpx;
  border-radius: 10rpx 28rpx 24rpx 10rpx;
  background: rgba(254, 250, 247, 0.88);
  box-shadow: 3rpx 3rpx 0 rgba(142, 86, 103, 0.08);
}

.review-rating--normal {
  border-radius: 26rpx 10rpx 26rpx 10rpx;
  background: rgba(237, 248, 240, 0.68);
}

.review-rating--adjust {
  border-radius: 28rpx 24rpx 10rpx 26rpx;
  background: rgba(249, 239, 237, 0.82);
}

.review-rating--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  box-shadow: 4rpx 5rpx 0 var(--brand-shadow);
  transform: translateY(-2rpx);
}

.review-rating__icon {
  margin-bottom: 7rpx;
}

.review-rating__label {
  font-size: 24rpx;
}

.review-note-head {
  align-items: flex-start;
}

.review-note {
  min-height: 210rpx;
  border-style: dashed;
  border-radius: 8rpx 30rpx 26rpx 8rpx;
  background:
    repeating-linear-gradient(
      0deg,
      transparent,
      transparent 46rpx,
      var(--brand-shadow) 46rpx,
      var(--brand-shadow) 48rpx
    ),
    var(--card);
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
}

.review-save-error {
  padding: 16rpx 18rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 8rpx 22rpx 22rpx 8rpx;
  background: var(--primary-bg);
}

.review-action {
  background: rgba(254, 250, 247, 0.98);
  box-shadow: 0 -6rpx 20rpx rgba(118, 63, 82, 0.08);
}

.review-action__button {
  border-radius: 10rpx 30rpx 28rpx 10rpx;
  box-shadow: 4rpx 5rpx 0 var(--primary-strong);
}
</style>
