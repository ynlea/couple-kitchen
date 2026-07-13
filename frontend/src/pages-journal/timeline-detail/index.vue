<template>
  <page-shell show-back back-title="时光详情">
    <view class="detail-page">
      <view v-if="isLoading" class="detail-state journal-card">
        <view class="washi-strip" />
        <line-icon name="journal-timeline" size="82rpx" />
        <text>正在翻开这一页</text>
      </view>

      <view v-else-if="error || !event" class="detail-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="78rpx" />
        <text class="detail-state__title">这页时光暂时不可用</text>
        <text class="detail-state__desc">{{ error || '没有找到对应记录' }}</text>
        <button class="detail-state__action" @tap="loadEvent">重新加载</button>
      </view>

      <view v-else class="detail-content">
        <view class="detail-heading">
          <line-icon :name="eventIcon" size="98rpx" />
          <view class="detail-heading__copy">
            <text class="detail-heading__date">{{ formatDate(event.occurredAt) }}</text>
            <text class="detail-heading__title">{{ event.title }}</text>
            <text v-if="event.summary" class="detail-heading__summary">{{ event.summary }}</text>
          </view>
          <line-icon class="detail-heading__petal" name="sakura-petal" size="42rpx" />
        </view>

        <view class="source-note journal-card">
          <view class="washi-strip" />
          <view class="source-note__label">自动收录 · {{ kindLabel }}</view>
          <view v-if="sourceImages.length" class="source-note__photos">
            <image
              v-for="photo in sourceImages"
              :key="photo"
              class="source-note__photo"
              :src="photo"
              mode="aspectFill"
              @tap="previewSource(photo)"
            />
          </view>
          <text v-if="sourceText" class="source-note__text">{{ sourceText }}</text>
        </view>

        <view class="reaction-note">
          <text class="section-title">给这一页贴个回应</text>
          <view class="reaction-row">
            <button
              v-for="reaction in event.reactions"
              :key="reaction.type"
              :class="['reaction-button', { 'reaction-button--selected': reaction.selectedByCurrentUser }]"
              :disabled="journalStore.isSaving"
              @tap="toggleReaction(reaction.type)"
            >
              <line-icon :name="getReactionIcon(reaction.type)" size="48rpx" />
              <text>{{ reaction.count }}</text>
            </button>
          </view>
        </view>

        <view class="supplement-section">
          <view class="section-head">
            <view>
              <text class="section-title">这一刻的补充</text>
              <text class="section-desc">每个人都可以留下自己的照片和一句话</text>
            </view>
            <button class="section-edit" @tap="openEditor">{{ mySupplement ? '编辑我的' : '补充这一页' }}</button>
          </view>

          <view v-if="!event.supplements.length" class="supplement-empty journal-card">
            <view class="washi-strip" />
            <line-icon name="photo-frame" size="72rpx" />
            <text>还没有人补充这一刻</text>
          </view>

          <view v-for="supplement in event.supplements" :key="supplement.id" class="supplement-card journal-card">
            <view class="washi-strip" />
            <view class="supplement-card__head">
              <text>{{ supplement.authorUserId === currentUserId ? '我留下的' : 'TA 留下的' }}</text>
              <text>{{ formatTime(supplement.updatedAt) }}</text>
            </view>
            <text v-if="supplement.note" class="supplement-card__note">{{ supplement.note }}</text>
            <view v-if="supplement.images.length" class="supplement-card__photos">
              <image
                v-for="image in supplement.images"
                :key="image.objectKey"
                class="supplement-card__photo"
                :src="image.url"
                mode="aspectFill"
                @tap="previewSupplement(supplement.images.map(item => item.url), image.url)"
              />
            </view>
          </view>
        </view>
      </view>
    </view>

    <template #floating>
      <view v-if="isEditorOpen" class="editor-overlay" @tap="closeEditor">
        <view class="editor-sheet journal-card" @tap.stop>
          <view class="washi-strip" />
          <view class="editor-sheet__head">
            <view>
              <text class="editor-sheet__title">补充这一页</text>
              <text class="editor-sheet__desc">最多 6 张照片和 200 个字</text>
            </view>
            <button class="editor-sheet__close" @tap="closeEditor"><line-icon name="close" size="34rpx" /></button>
          </view>
          <textarea v-model="draftNote" class="editor-note" maxlength="200" placeholder="写下一句当时的心情..." />
          <view class="editor-photos">
            <view v-for="(photo, index) in draftPhotos" :key="photo.url" class="editor-photo">
              <image :src="photo.url" mode="aspectFill" />
              <button @tap="removePhoto(index)"><line-icon name="close" size="24rpx" /></button>
            </view>
            <button v-if="draftPhotos.length < 6" class="editor-photo editor-photo--add" @tap="choosePhotos">
              <line-icon name="plus" size="40rpx" />
              <text>照片</text>
            </button>
          </view>
          <text v-if="saveError" class="editor-error">{{ saveError }}</text>
          <view class="editor-actions">
            <button v-if="mySupplement" class="editor-delete" :disabled="journalStore.isSaving" @tap="deleteMine">删除我的补充</button>
            <button class="editor-save" :disabled="journalStore.isSaving" @tap="saveEditor">
              {{ journalStore.isSaving ? '保存中...' : '保存' }}
            </button>
          </view>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import { useAuthStore } from '../../stores/auth'
import { useJournalEventsStore } from '../../stores/journal-events'
import type { JournalEvent, JournalReactionType } from '../../types/journal-event'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { pickAndCropImages } from '../../utils/image-picker'

interface DraftPhoto {
  url: string
  objectKey: string | null
  localPath: string | null
}

const journalStore = useJournalEventsStore()
const authStore = useAuthStore()
const eventId = Taro.getCurrentInstance().router?.params?.eventId?.trim() ?? ''
const event = ref<JournalEvent | null>(null)
const isLoading = ref(Boolean(eventId))
const error = ref(eventId ? '' : '缺少时光记录参数')
const isEditorOpen = ref(false)
const draftNote = ref('')
const draftPhotos = ref<DraftPhoto[]>([])
const saveError = ref('')

const currentUserId = computed(() => authStore.user?.id ?? '')
const mySupplement = computed(() => event.value?.supplements.find(item => item.authorUserId === currentUserId.value) ?? null)
const eventIcon = computed<IconName>(() => {
  if (event.value?.kind === 'order_completed') return 'hot-dish'
  if (event.value?.kind === 'review_saved') return 'rating-flower'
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
  if (typeof payload.photoUrl === 'string' && payload.photoUrl) return [payload.photoUrl]
  if (!Array.isArray(payload.items)) return []
  return payload.items.flatMap(item => {
    if (!item || typeof item !== 'object') return []
    const imageUrl = (item as { imageUrl?: unknown }).imageUrl
    return typeof imageUrl === 'string' && imageUrl ? [imageUrl] : []
  }).slice(0, 6)
})
const sourceText = computed(() => {
  const payload = event.value?.payload ?? {}
  return typeof payload.note === 'string' ? payload.note : ''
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

function openEditor () {
  draftNote.value = mySupplement.value?.note ?? ''
  draftPhotos.value = (mySupplement.value?.images ?? []).map(image => ({
    url: image.url,
    objectKey: image.objectKey,
    localPath: null
  }))
  saveError.value = ''
  isEditorOpen.value = true
}

function closeEditor () {
  if (journalStore.isSaving) return
  isEditorOpen.value = false
}

async function choosePhotos () {
  const remaining = 6 - draftPhotos.value.length
  if (remaining <= 0) return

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
    // 用户取消选图时保留已有草稿照片。
  }
}

function removePhoto (index: number) {
  draftPhotos.value.splice(index, 1)
}

async function saveEditor () {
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
    Taro.showToast({ title: '已收进这一页', icon: 'success' })
  } catch (reason) {
    saveError.value = reason instanceof Error ? reason.message : '保存失败，请重试'
  }
}

async function deleteMine () {
  const { confirm } = await Taro.showModal({ title: '删除我的补充？', content: '系统事件会保留，只删除你添加的照片和文字。' })
  if (!confirm) return
  event.value = await journalStore.removeSupplement(eventId)
  isEditorOpen.value = false
}

async function toggleReaction (type: JournalReactionType) {
  event.value = await journalStore.toggleReaction(eventId, type)
}

function getReactionIcon (type: JournalReactionType): IconName {
  if (type === 'heart') return 'heart'
  if (type === 'star') return 'star'
  return 'sakura-cluster'
}

function previewSource (current: string) { Taro.previewImage({ current, urls: sourceImages.value }) }
function previewSupplement (urls: string[], current: string) { Taro.previewImage({ current, urls }) }
function formatDate (value: string) { return new Date(value).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) }
function formatTime (value: string) { return new Date(value).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }
</script>

<style lang="scss">
.detail-page { min-height: 100%; padding: 12rpx 28rpx calc(64rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.detail-state { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12rpx; margin-top: 44rpx; padding: 72rpx 28rpx 42rpx; color: var(--text-secondary); text-align: center; }
.detail-state__title { color: var(--text); font-size: 29rpx; font-weight: 700; }
.detail-state__desc { font-size: 23rpx; }
.detail-state__action { margin-top: 10rpx; padding: 14rpx 34rpx; border: 0; border-radius: 8rpx 20rpx 16rpx 10rpx; background: var(--primary); color: #fff; font-size: 24rpx; }
.detail-content { display: flex; flex-direction: column; gap: 26rpx; }
.detail-heading { position: relative; display: flex; align-items: center; gap: 18rpx; padding: 2rpx 10rpx 10rpx; }
.detail-heading__copy { min-width: 0; flex: 1; }
.detail-heading__date { color: var(--primary); font-size: 21rpx; font-weight: 700; }
.detail-heading__title { display: block; margin-top: 2rpx; color: var(--text); font-size: 36rpx; font-weight: 800; }
.detail-heading__summary { display: block; margin-top: 5rpx; color: var(--text-secondary); font-size: 23rpx; }
.detail-heading__petal { position: absolute; right: 0; top: -6rpx; pointer-events: none; }
.source-note { position: relative; padding: 36rpx 24rpx 24rpx; overflow: hidden; }
.source-note__label { color: var(--primary); font-size: 21rpx; font-weight: 700; }
.source-note__photos, .supplement-card__photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; margin-top: 16rpx; }
.source-note__photo, .supplement-card__photo { width: 100%; aspect-ratio: 1; border-radius: 6rpx; background: var(--gray-bg); }
.source-note__text { display: block; margin-top: 16rpx; color: var(--text-secondary); font-size: 24rpx; line-height: 1.6; }
.reaction-note { padding: 0 6rpx; }
.section-title { display: block; color: var(--text); font-size: 29rpx; font-weight: 800; }
.section-desc { display: block; margin-top: 4rpx; color: var(--text-tertiary); font-size: 21rpx; }
.reaction-row { display: flex; gap: 14rpx; margin-top: 14rpx; }
.reaction-button { display: flex; width: 118rpx; height: 72rpx; align-items: center; justify-content: center; gap: 8rpx; border: 2rpx dashed var(--border); border-radius: 10rpx 22rpx 16rpx 12rpx; background: var(--paper); color: var(--text-secondary); font-size: 22rpx; }
.reaction-button--selected { border-color: var(--primary); background: var(--primary-bg); color: var(--primary); box-shadow: 2rpx 3rpx 0 var(--sakura-shadow); }
.supplement-section { display: flex; flex-direction: column; gap: 18rpx; }
.section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 18rpx; padding: 0 6rpx; }
.section-edit { flex-shrink: 0; padding: 12rpx 20rpx; border: 0; border-radius: 8rpx 18rpx 16rpx 10rpx; background: var(--primary); color: #fff; font-size: 22rpx; }
.supplement-empty { position: relative; display: flex; align-items: center; gap: 16rpx; padding: 38rpx 24rpx 24rpx; color: var(--text-secondary); font-size: 23rpx; }
.supplement-card { position: relative; padding: 36rpx 24rpx 24rpx; overflow: hidden; }
.supplement-card:nth-child(even) { transform: rotate(0.2deg); }
.supplement-card__head { display: flex; justify-content: space-between; color: var(--text-tertiary); font-size: 20rpx; }
.supplement-card__note { display: block; margin-top: 14rpx; color: var(--text); font-size: 25rpx; line-height: 1.65; white-space: pre-wrap; }
.editor-overlay { position: fixed; z-index: 80; inset: 0; display: flex; align-items: flex-end; background: rgba(57, 35, 44, 0.36); }
.editor-sheet { position: relative; width: 100%; max-height: 82vh; padding: 42rpx 28rpx calc(28rpx + env(safe-area-inset-bottom)); overflow-y: auto; border-radius: 18rpx 18rpx 0 0; box-sizing: border-box; }
.editor-sheet__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20rpx; }
.editor-sheet__title { display: block; color: var(--text); font-size: 31rpx; font-weight: 800; }
.editor-sheet__desc { display: block; margin-top: 4rpx; color: var(--text-secondary); font-size: 22rpx; }
.editor-sheet__close { width: 64rpx; height: 64rpx; border: 0; background: transparent; }
.editor-note { width: 100%; min-height: 170rpx; margin-top: 22rpx; padding: 20rpx; border: 2rpx dashed var(--border); border-radius: 8rpx 20rpx 16rpx 10rpx; background: var(--paper-warm); box-sizing: border-box; color: var(--text); font-size: 25rpx; }
.editor-photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12rpx; margin-top: 18rpx; }
.editor-photo { position: relative; width: 100%; aspect-ratio: 1; overflow: hidden; border-radius: 8rpx; background: var(--gray-bg); }
.editor-photo image { width: 100%; height: 100%; }
.editor-photo > button { position: absolute; right: 4rpx; top: 4rpx; display: flex; width: 42rpx; height: 42rpx; align-items: center; justify-content: center; border: 0; border-radius: 50%; background: rgba(255,255,255,.88); }
.editor-photo--add { display: flex; flex-direction: column; align-items: center; justify-content: center; border: 2rpx dashed var(--border); color: var(--primary); font-size: 21rpx; }
.editor-error { display: block; margin-top: 14rpx; color: #d94761; font-size: 22rpx; }
.editor-actions { display: flex; gap: 14rpx; margin-top: 22rpx; }
.editor-delete, .editor-save { min-height: 76rpx; border: 0; border-radius: 8rpx 20rpx 16rpx 10rpx; font-size: 24rpx; }
.editor-delete { flex: 1; background: var(--gray-bg); color: #c1485d; }
.editor-save { flex: 2; background: var(--primary); color: #fff; font-weight: 700; }
</style>
