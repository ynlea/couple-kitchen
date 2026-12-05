<template>
  <page-shell show-back back-title="时光详情">
    <view class="detail-page">
      <view v-if="isLoading" class="detail-state journal-card">
        <view class="washi-strip" />
        <line-icon name="journal-timeline" size="78rpx" />
        <text class="detail-state__title">正在翻开这一页…</text>
      </view>

      <view v-else-if="error || !event" class="detail-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="76rpx" />
        <text class="detail-state__title">这页时光暂时不可用</text>
        <text class="detail-state__desc">{{ error || '没有找到对应记录' }}</text>
        <button class="detail-state__action" @tap="loadEvent">重新加载</button>
      </view>

      <view v-else class="detail-content">
        <!-- 顶部樱花丝绒页头卡 -->
        <view class="detail-hero journal-card">
          <view class="washi-strip" />
          <view class="detail-hero__orb" />
          <view class="detail-hero__row">
            <view class="detail-hero__icon">
              <line-icon :name="eventIcon" size="64rpx" />
            </view>
            <view class="detail-hero__copy">
              <view class="detail-hero__meta">
                <text class="detail-hero__kind">{{ kindLabel }}</text>
                <text class="detail-hero__date">{{ formatDate(event.occurredAt) }}</text>
              </view>
              <text class="detail-hero__title">{{ event.title }}</text>
              <text v-if="event.summary" class="detail-hero__summary">{{ event.summary }}</text>
            </view>
          </view>
        </view>

        <!-- 自动收录来源卡片（保留 1/2/3/4+ 照片墙契约 + 订单类跳原订单） -->
        <view class="source-note journal-card">
          <view class="washi-strip" />
          <view class="source-note__head">
            <text class="source-note__label">自动收录 · {{ kindLabel }}</text>
            <button
              v-if="sourceOrderId"
              class="source-note__order-link"
              hover-class="td-btn--pressed"
              @tap="openSourceOrder"
            >
              <text>查看原订单</text>
              <line-icon name="arrow-right" size="22rpx" />
            </button>
          </view>

          <view
            v-if="sourcePhotoLayout.cells.length"
            :class="['photo-wall', `photo-wall--${sourcePhotoLayout.mode}`]"
          >
            <view class="photo-wall__inner">
              <view
                v-for="cell in sourcePhotoLayout.cells"
                :key="`source-${cell.index}`"
                :class="['photo-wall__cell', { 'photo-wall__cell--hero': cell.hero }]"
                @tap="previewSource(cell.url)"
              >
                <image class="photo-wall__image" :src="cell.url" mode="aspectFill" />
                <view v-if="cell.overlay" class="photo-wall__overlay">{{ cell.overlay }}</view>
              </view>
            </view>
          </view>

          <text v-if="sourceText" class="source-note__text">{{ sourceText }}</text>
        </view>

        <!-- 回应贴纸区（带清晰中文标签） -->
        <view class="reaction-card journal-card">
          <view class="washi-strip" />
          <text class="section-title">给这一页贴个回应</text>
          <view class="reaction-row">
            <button
              v-for="reaction in event.reactions"
              :key="reaction.type"
              :class="['reaction-button', { 'reaction-button--selected': reaction.selectedByCurrentUser }]"
              hover-class="td-btn--pressed"
              :disabled="journalStore.isSaving"
              @tap="toggleReaction(reaction.type)"
            >
              <line-icon :name="getReactionIcon(reaction.type)" size="40rpx" />
              <text class="reaction-button__label">{{ getReactionLabel(reaction.type) }}</text>
              <text class="reaction-button__count">{{ reaction.count }}</text>
            </button>
          </view>
        </view>

        <!-- 双方补充区 -->
        <view class="supplement-section">
          <view class="section-head">
            <view>
              <text class="section-title">这一刻的补充</text>
              <text class="section-desc">每个人都可以留下自己的照片和一句话</text>
            </view>
            <button
              class="section-edit"
              hover-class="td-btn--pressed"
              @tap="openEditor"
            >
              {{ mySupplement ? '编辑我的' : '补充这一页' }}
            </button>
          </view>

          <view v-if="!event.supplements.length" class="supplement-empty journal-card">
            <view class="washi-strip" />
            <line-icon name="photo-frame" size="70rpx" />
            <text class="supplement-empty__title">还没有人补充这一刻</text>
            <text class="supplement-empty__desc">贴几张当天的随手拍或一句话心情吧</text>
          </view>

          <view v-for="card in supplementCards" :key="card.id" class="supplement-card journal-card">
            <view class="washi-strip" />
            <view class="supplement-card__head">
              <text :class="['supplement-card__author', { 'supplement-card__author--mine': card.isMine }]">
                {{ card.isMine ? '我留下的' : 'TA 留下的' }}
              </text>
              <text class="supplement-card__time">{{ card.timeLabel }}</text>
            </view>
            <text v-if="card.note" class="supplement-card__note">{{ card.note }}</text>
            <view
              v-if="card.layout.cells.length"
              :class="['photo-wall', `photo-wall--${card.layout.mode}`]"
            >
              <view class="photo-wall__inner">
                <view
                  v-for="cell in card.layout.cells"
                  :key="`${card.id}-${cell.index}`"
                  :class="['photo-wall__cell', { 'photo-wall__cell--hero': cell.hero }]"
                  @tap="previewSupplement(card.urls, cell.url)"
                >
                  <image class="photo-wall__image" :src="cell.url" mode="aspectFill" />
                  <view v-if="cell.overlay" class="photo-wall__overlay">{{ cell.overlay }}</view>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 统一全局自适应底部抽屉：补充这一页 -->
    <template #floating>
      <app-bottom-sheet
        :open="isEditorOpen"
        :title="mySupplement ? '编辑我的补充' : '补充这一页'"
        description="最多上传 6 张照片，写下 200 字以内的当时心情"
        icon="photo-frame"
        variant="sheet"
        :content-key="draftPhotos.length"
        :busy="journalStore.isSaving"
        @close="requestCloseEditor"
      >
        <view class="td-sheet">
          <view class="td-sheet-group">
            <view class="td-sheet-head">
              <text class="td-sheet-group__title">一句心情（选填）</text>
              <text class="td-sheet-count">{{ draftNote.length }}/200</text>
            </view>
            <textarea
              v-model="draftNote"
              class="editor-note"
              maxlength="200"
              placeholder="写下一句当时的心情或小趣事…"
            />
          </view>

          <view class="td-sheet-group">
            <view class="td-sheet-head">
              <text class="td-sheet-group__title">随手拍照片（选填）</text>
              <text class="td-sheet-count">{{ draftPhotos.length }}/6 张</text>
            </view>
            <view class="editor-photos">
              <view v-for="(photo, index) in draftPhotos" :key="`${photo.url}-${index}`" class="editor-photo">
                <image
                  class="editor-photo__image"
                  :src="photo.url"
                  mode="aspectFill"
                  @tap="previewDraftPhoto(photo.url)"
                />
                <button class="editor-photo__remove" @tap.stop="removePhoto(index)">
                  <line-icon name="close" size="22rpx" />
                </button>
              </view>

              <button
                v-if="draftPhotos.length < 6"
                class="editor-photo editor-photo--add"
                hover-class="td-btn--pressed"
                @tap="choosePhotos"
              >
                <view class="editor-photo__add-inner">
                  <line-icon name="plus" size="38rpx" />
                  <text>添加照片</text>
                </view>
              </button>
            </view>
          </view>
        </view>

        <template #footer>
          <text v-if="saveError" class="editor-error">{{ saveError }}</text>
          <view class="editor-actions">
            <button
              v-if="mySupplement"
              class="editor-delete"
              hover-class="td-btn--pressed"
              :disabled="journalStore.isSaving"
              @tap="deleteMine"
            >
              删除补充
            </button>
            <button
              class="editor-save"
              hover-class="td-btn--pressed"
              :disabled="journalStore.isSaving"
              @tap="saveEditor"
            >
              {{ journalStore.isSaving ? '保存中…' : '收进这一页' }}
            </button>
          </view>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import { buildOrderDetailRoute } from '../../constants/navigation'
import { useAuthStore } from '../../stores/auth'
import { useJournalEventsStore } from '../../stores/journal-events'
import { useThemeStore } from '../../stores/theme'
import type { JournalEvent, JournalReactionType, JournalSupplement } from '../../types/journal-event'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { pickAndCropImages } from '../../utils/image-picker'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface DraftPhoto {
  url: string
  objectKey: string | null
  localPath: string | null
}

interface PhotoCell {
  index: number
  url: string
  hero: boolean
  overlay: string
}

interface PhotoLayout {
  mode: 'single' | 'pair' | 'tri' | 'grid'
  cells: PhotoCell[]
}

interface SupplementCardView {
  id: string
  isMine: boolean
  timeLabel: string
  note: string | null
  urls: string[]
  layout: PhotoLayout
}

const journalStore = useJournalEventsStore()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const eventId = Taro.getCurrentInstance().router?.params?.eventId?.trim() ?? ''
const event = ref<JournalEvent | null>(null)
const isLoading = ref(Boolean(eventId))
const error = ref(eventId ? '' : '缺少时光记录参数')
const isEditorOpen = ref(false)
const draftNote = ref('')
const draftPhotos = ref<DraftPhoto[]>([])
const initialDraftSnapshot = ref('')
const saveError = ref('')

const currentUserId = computed(() => authStore.user?.id ?? '')
const mySupplement = computed(() => event.value?.supplements.find(item => item.authorUserId === currentUserId.value) ?? null)
const sourceOrderId = computed(() => {
  if (!event.value) return ''
  if (event.value.sourceType === 'order' && event.value.sourceId) return event.value.sourceId
  const payloadOrderId = event.value.payload?.orderId
  return typeof payloadOrderId === 'string' && payloadOrderId.trim() ? payloadOrderId.trim() : ''
})
const eventIcon = computed<IconName>(() => {
  if (event.value?.kind === 'order_completed') return 'hot-dish'
  if (event.value?.kind === 'review_saved') return 'deco-rating'
  if (event.value?.kind === 'wish_completed') return 'wish-completed'
  return 'calendar-date'
})
const kindLabel = computed(() => {
  if (event.value?.kind === 'order_completed') return '共同点餐'
  if (event.value?.kind === 'review_saved') return '菜品评价'
  if (event.value?.kind === 'wish_completed') return '愿望完成'
  return '纪念日'
})
const sourceImages = computed(() => {
  const payload = event.value?.payload ?? {}
  const urls: string[] = []
  const seen = new Set<string>()

  const push = (value: unknown) => {
    if (typeof value !== 'string') return
    const url = value.trim()
    if (!url || seen.has(url)) return
    seen.add(url)
    urls.push(url)
  }

  push(payload.photoUrl)
  push(payload.dishImageUrl)

  if (Array.isArray(payload.items)) {
    for (const item of payload.items) {
      if (!item || typeof item !== 'object') continue
      push((item as { imageUrl?: unknown }).imageUrl)
    }
  }

  return urls
})
const sourcePhotoLayout = computed(() => buildPhotoLayout(sourceImages.value))
const sourceText = computed(() => {
  const payload = event.value?.payload ?? {}
  return typeof payload.note === 'string' ? payload.note : ''
})
const supplementCards = computed<SupplementCardView[]>(() => {
  if (!event.value) return []
  return event.value.supplements.map(supplement => {
    const urls = getSupplementUrls(supplement)
    return {
      id: supplement.id,
      isMine: supplement.authorUserId === currentUserId.value,
      timeLabel: formatTime(supplement.updatedAt),
      note: supplement.note,
      urls,
      layout: buildPhotoLayout(urls)
    }
  })
})

void loadEvent()

async function loadEvent () {
  if (!eventId) return
  isLoading.value = true
  error.value = ''
  try {
    const allowed = await ensureMainPageAccess()
    if (!allowed) return
    event.value = await journalStore.loadEvent(eventId)
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '加载失败'
  } finally {
    isLoading.value = false
  }
}

function openSourceOrder () {
  if (!sourceOrderId.value) return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildOrderDetailRoute(sourceOrderId.value) })
}

function snapshotDraft () {
  return JSON.stringify({
    note: draftNote.value.trim(),
    photos: draftPhotos.value.map(item => item.objectKey || item.url)
  })
}

function openEditor () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  draftNote.value = mySupplement.value?.note ?? ''
  draftPhotos.value = (mySupplement.value?.images ?? []).map(image => ({
    url: image.url,
    objectKey: image.objectKey,
    localPath: null
  }))
  saveError.value = ''
  initialDraftSnapshot.value = snapshotDraft()
  isEditorOpen.value = true
}

async function requestCloseEditor () {
  if (journalStore.isSaving) return
  if (snapshotDraft() !== initialDraftSnapshot.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存的补充？',
      content: '当前添加的文字和照片尚未保存，关闭后不会保留。',
      confirmText: '放弃',
      confirmColor: themeStore.chrome.danger
    })
    if (!confirm) return
  }
  isEditorOpen.value = false
}

async function choosePhotos () {
  const remaining = 6 - draftPhotos.value.length
  if (remaining <= 0) return
  triggerLightHaptic()

  try {
    const paths = await pickAndCropImages({
      count: remaining,
      cropScale: '4:3',
      sizeType: ['compressed'],
      sourceType: ['album', 'camera']
    })
    draftPhotos.value.push(...paths.map(path => ({
      url: path,
      localPath: path,
      objectKey: null
    })))
  } catch {
    // 用户取消选图时保留已有草稿照片
  }
}

function previewDraftPhoto (url: string) {
  const urls = draftPhotos.value.map(item => item.url).filter(Boolean)
  if (urls.length === 0) return
  Taro.previewImage({ current: url, urls })
}

function removePhoto (index: number) {
  triggerLightHaptic()
  draftPhotos.value.splice(index, 1)
}

async function saveEditor () {
  topUpSubscriptionsOnUserGesture()
  saveError.value = ''
  const note = draftNote.value.trim()
  if (!note && draftPhotos.value.length === 0) {
    saveError.value = '请至少添加一句话或一张照片'
    return
  }
  try {
    const objectKeys: string[] = []
    for (const photo of draftPhotos.value) {
      if (photo.objectKey) {
        objectKeys.push(photo.objectKey)
      } else if (photo.localPath) {
        const uploaded = await journalStore.uploadPhoto(photo.localPath)
        photo.objectKey = uploaded.objectKey
        photo.url = uploaded.url
        photo.localPath = null
        objectKeys.push(uploaded.objectKey)
      }
    }
    event.value = await journalStore.saveSupplement(eventId, { note: note || null, imageObjectKeys: objectKeys })
    isEditorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: '已收进这一页', icon: 'success' })
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : '保存失败，请重试'
  }
}

async function deleteMine () {
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '删除我的补充？',
    content: '系统收录的事件会保留，只删除你添加的照片和文字。',
    confirmText: '确认删除',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return
  try {
    event.value = await journalStore.removeSupplement(eventId)
    isEditorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: '已删除补充', icon: 'none' })
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : '删除失败，请重试'
  }
}

async function toggleReaction (type: JournalReactionType) {
  triggerLightHaptic()
  event.value = await journalStore.toggleReaction(eventId, type)
}

function getReactionIcon (type: JournalReactionType): IconName {
  if (type === 'heart') return 'heart'
  if (type === 'star') return 'star'
  return 'deco-cluster'
}

function getReactionLabel (type: JournalReactionType) {
  if (type === 'heart') return '喜欢'
  if (type === 'star') return '珍藏'
  return '撒花'
}

function getSupplementUrls (supplement: JournalSupplement) {
  return supplement.images
    .map(image => (typeof image.url === 'string' ? image.url.trim() : ''))
    .filter(Boolean)
}

function buildPhotoLayout (urls: string[]): PhotoLayout {
  const safeUrls = urls.filter(url => typeof url === 'string' && url.trim().length > 0)
  if (!safeUrls.length) return { mode: 'single', cells: [] }
  if (safeUrls.length === 1) {
    return { mode: 'single', cells: [{ index: 0, url: safeUrls[0], hero: false, overlay: '' }] }
  }
  if (safeUrls.length === 2) {
    return { mode: 'pair', cells: safeUrls.map((url, index) => ({ index, url, hero: false, overlay: '' })) }
  }
  if (safeUrls.length === 3) {
    return { mode: 'tri', cells: safeUrls.map((url, index) => ({ index, url, hero: index === 0, overlay: '' })) }
  }

  const maxVisible = 6
  const visible = safeUrls.slice(0, maxVisible)
  const overflow = Math.max(0, safeUrls.length - maxVisible)
  return {
    mode: 'grid',
    cells: visible.map((url, index) => ({
      index,
      url,
      hero: index === 0,
      overlay: index === visible.length - 1 && overflow > 0 ? `+${overflow}` : ''
    }))
  }
}

function previewSource (current: string) {
  Taro.previewImage({ current, urls: sourceImages.value })
}

function previewSupplement (urls: string[], current: string) {
  Taro.previewImage({ current, urls })
}

function formatDate (value: string) {
  return new Date(value).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}

function formatTime (value: string) {
  return new Date(value).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<style lang="scss">
.detail-page {
  min-height: 100%;
  padding: 16rpx 28rpx calc(64rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.detail-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 32rpx;
  padding: 72rpx 28rpx 48rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.detail-state__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
}

.detail-state__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.detail-state__action {
  height: 68rpx;
  margin-top: 10rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
  box-shadow: var(--cta-shadow);
}

.detail-state__action::after,
.source-note__order-link::after,
.reaction-button::after,
.section-edit::after,
.editor-photo__remove::after,
.editor-photo--add::after,
.editor-delete::after,
.editor-save::after {
  border: 0;
}

.td-btn--pressed {
  transform: scale(0.96);
  opacity: 0.92;
}

.detail-content {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

/* 顶部樱花页头卡 */
.detail-hero {
  position: relative;
  overflow: hidden;
  padding: 26rpx 24rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.detail-hero__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 190rpx;
  height: 190rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.detail-hero__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.detail-hero__icon {
  display: flex;
  width: 88rpx;
  height: 88rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
}

.detail-hero__copy {
  min-width: 0;
  flex: 1;
}

.detail-hero__meta {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.detail-hero__kind {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
}

.detail-hero__date {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 21rpx;
  font-weight: 600;
}

.detail-hero__title {
  display: block;
  margin-top: 8rpx;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.3;
}

.detail-hero__summary {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.source-note {
  position: relative;
  padding: 24rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.source-note__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.source-note__label {
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
}

.source-note__order-link {
  display: inline-flex;
  height: 50rpx;
  align-items: center;
  gap: 4rpx;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.source-note__text {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 16rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
}

/* 照片墙契约：保持固定宽高比容器与 1/2/3/4+ 格栅 */
.photo-wall {
  position: relative;
  z-index: 2;
  width: 100%;
  margin-top: 16rpx;
  height: 0;
  overflow: hidden;
  border-radius: 16rpx;
}

.photo-wall--single {
  padding-bottom: 75%;
}

.photo-wall--pair {
  padding-bottom: 50%;
}

.photo-wall--tri {
  padding-bottom: 66.666%;
}

.photo-wall--grid {
  padding-bottom: 100%;
}

.photo-wall__inner {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: grid;
  gap: 10rpx;
}

.photo-wall--single .photo-wall__inner {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
}

.photo-wall--pair .photo-wall__inner {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: 1fr;
}

.photo-wall--tri .photo-wall__inner {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  grid-auto-flow: dense;
}

.photo-wall--grid .photo-wall__inner {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
  grid-auto-flow: dense;
}

.photo-wall__cell {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 12rpx;
  background: var(--gray-bg);
}

.photo-wall--tri .photo-wall__cell--hero,
.photo-wall--grid .photo-wall__cell--hero {
  grid-column: span 2;
  grid-row: span 2;
}

.photo-wall__image {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.photo-wall__overlay {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 1;
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  background: var(--overlay);
  color: #fff;
  font-size: 30rpx;
  font-weight: 800;
}

/* 回应贴纸 */
.reaction-card {
  position: relative;
  overflow: hidden;
  padding: 24rpx;
  border: 1rpx solid var(--border-soft);
}

.section-title {
  position: relative;
  z-index: 2;
  display: block;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.section-desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.reaction-row {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}

.reaction-button {
  display: flex;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 0 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  line-height: 1;
}

.reaction-button--selected {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: var(--card-shadow-sm);
}

.reaction-button__label {
  font-size: 22rpx;
  font-weight: 600;
}

.reaction-button__count {
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 700;
}

/* 补充区 */
.supplement-section {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 0 4rpx;
}

.section-edit {
  display: flex;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.supplement-empty {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 46rpx 24rpx;
  border: 1rpx dashed var(--border);
  text-align: center;
}

.supplement-empty__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.supplement-empty__desc {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.supplement-card {
  position: relative;
  overflow: hidden;
  padding: 24rpx;
  border: 1rpx solid var(--border-soft);
}

.supplement-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.supplement-card__author {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}

.supplement-card__author--mine {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.supplement-card__time {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.supplement-card__note {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 14rpx;
  color: var(--text);
  font-size: 25rpx;
  line-height: 1.65;
}

/* 统一底部弹窗内表单 */
.td-sheet {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.td-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.td-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.td-sheet-group__title {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.td-sheet-count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.editor-note {
  width: 100%;
  height: 168rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  box-sizing: border-box;
  color: var(--text);
  font-size: 25rpx;
  line-height: 1.55;
}

.editor-photos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}

.editor-photo {
  position: relative;
  width: 100%;
  height: 186rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
}

.editor-photo__image {
  width: 100%;
  height: 100%;
}

.editor-photo__remove {
  position: absolute;
  top: 8rpx;
  right: 8rpx;
  display: flex;
  width: 44rpx;
  height: 44rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border-radius: 50%;
  background: var(--overlay-strong);
  color: #fff;
}

.editor-photo--add {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 1rpx dashed var(--border-strong);
  background: var(--primary-bg);
}

.editor-photo__add-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.2;
}

.editor-error {
  display: block;
  margin-bottom: 12rpx;
  color: var(--danger);
  font-size: 22rpx;
}

.editor-actions {
  display: flex;
  gap: 14rpx;
}

.editor-delete {
  display: flex;
  flex: 1;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
}

.editor-save {
  display: flex;
  flex: 2;
  height: 82rpx;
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

.editor-delete[disabled],
.editor-save[disabled] {
  opacity: 0.56;
  box-shadow: none;
}
</style>
