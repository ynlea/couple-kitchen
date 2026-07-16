<template>
  <page-shell show-back back-title="小事备忘录">
    <template #headerAction>
      <button class="notes-header-add" aria-label="记下一件小事" @tap="openEditor(null)">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>

    <view class="notes-page">
      <view class="notes-heading">
        <line-icon name="note" size="96rpx" />
        <view class="notes-heading__copy">
          <text class="notes-heading__eyebrow">LITTLE THINGS</text>
          <text class="notes-heading__title">记住关于你的事</text>
          <text class="notes-heading__desc">喜欢的味道、重要尺寸，也可以藏一份惊喜</text>
        </view>
        <line-icon class="notes-heading__petal" name="deco-petal" size="42rpx" />
      </view>

      <view class="notes-toolbar journal-card">
        <view class="washi-strip" />
        <line-icon class="notes-toolbar__tape" name="deco-journal-tape" size="96rpx" />
        <view class="notes-search">
          <line-icon name="search" size="34rpx" />
          <input
            v-model="search"
            class="notes-search__input"
            placeholder="搜索备忘"
            confirm-type="search"
            @confirm="load"
          />
        </view>
        <scroll-view class="notes-filters" :scroll-x="true">
          <view class="notes-filters__row">
            <button
              :class="['notes-filter', { 'notes-filter--active': !category }]"
              @tap="selectCategory(null)"
            >
              全部
            </button>
            <button
              v-for="item in COUPLE_NOTE_CATEGORIES"
              :key="item.key"
              :class="['notes-filter', { 'notes-filter--active': category === item.key }]"
              @tap="selectCategory(item.key)"
            >
              {{ item.label }}
            </button>
          </view>
        </scroll-view>
      </view>

      <view v-if="loading" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="note" size="72rpx" />
        <text>正在整理小纸条</text>
      </view>
      <view v-else-if="error" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text>{{ error }}</text>
        <view class="state-action" role="button" @tap="refresh">重试</view>
      </view>
      <view v-else-if="!notes.length" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="gift" size="80rpx" />
        <text class="state-title">还没有写下小事</text>
        <text class="state-desc">下一次注意到 TA 的喜好，就收进这里</text>
      </view>

      <view v-else class="notes-wall">
        <view v-if="pinnedNotes.length" class="wall-section">
          <view class="section-head">
            <line-icon name="deco-journal-tape" size="36rpx" />
            <text>置顶便签</text>
          </view>
          <button
            v-for="(note, index) in pinnedNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index), { overdue: isOverdue(note), tilt: index % 2 === 1 }]"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />
            <line-icon class="note-card__tape" name="deco-journal-tape" size="92rpx" />
            <line-icon class="note-card__deco" name="deco-corner" size="96rpx" />
            <view class="note-meta">
              <text class="note-tag">{{ categoryLabel(note.category) }}</text>
              <view class="visibility">
                <line-icon :name="note.visibility === 'private' ? 'settings' : 'heart'" size="28rpx" />
                <text>{{ note.visibility === 'private' ? '仅自己' : '双方可见' }}</text>
              </view>
            </view>
            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>
            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { overdue: isOverdue(note) }]">
                <line-icon name="clock" size="26rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <text v-else class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
              <text v-if="hasReminder(note)" class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </button>
        </view>

        <view v-if="regularNotes.length" class="wall-section">
          <view v-if="pinnedNotes.length" class="section-head muted">
            <line-icon name="note" size="32rpx" />
            <text>其他便签</text>
          </view>
          <button
            v-for="(note, index) in regularNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index + pinnedNotes.length), { overdue: isOverdue(note), tilt: index % 2 === 1 }]"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />
            <line-icon
              class="note-card__deco"
              :name="index % 2 === 0 ? 'deco-petal' : 'heart'"
              size="42rpx"
            />
            <view class="note-meta">
              <text class="note-tag">{{ categoryLabel(note.category) }}</text>
              <view class="visibility">
                <line-icon :name="note.visibility === 'private' ? 'settings' : 'heart'" size="28rpx" />
                <text>{{ note.visibility === 'private' ? '仅自己' : '双方可见' }}</text>
              </view>
            </view>
            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>
            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { overdue: isOverdue(note) }]">
                <line-icon name="clock" size="26rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <text v-else class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
              <text v-if="hasReminder(note)" class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </button>
        </view>
      </view>
    </view>

    <template #floating>
      <view v-if="editorOpen" class="overlay" @tap="closeEditor">
        <view class="editor" @tap.stop>
          <view class="editor-paper">
            <view class="washi-strip" />
            <line-icon class="editor-deco" name="deco-corner" size="122rpx" />

            <view class="editor-head">
              <view>
                <text class="editor-eyebrow">STICKY NOTE</text>
                <text class="editor-title">
                  {{ isPartnerReadonly ? '查看小事' : (editing ? '编辑小事' : '新备忘') }}
                </text>
              </view>
              <view class="editor-close" role="button" aria-label="关闭" @tap="closeEditor">
                <line-icon name="close" size="48rpx" />
              </view>
            </view>
            <view class="editor-divider">
              <line-icon name="deco-petal" size="30rpx" />
            </view>

            <text class="field-label">标题</text>
            <input
              v-model="form.title"
              class="field-input"
              maxlength="80"
              placeholder="例如：咖啡不要加糖"
              :disabled="isPartnerReadonly"
            />

            <text class="field-label">内容</text>
            <textarea
              v-model="form.content"
              class="field-textarea"
              maxlength="2000"
              placeholder="把具体的小细节写在这里"
              :disabled="isPartnerReadonly"
            />

            <text class="field-label">分类</text>
            <picker
              :range="categoryLabels"
              :value="categoryIndex"
              :disabled="isPartnerReadonly"
              @change="changeCategory"
            >
              <view class="field-input">{{ categoryLabel(form.category) }}</view>
            </picker>

            <text class="field-label">谁可以看见</text>
            <view class="choice-grid">
              <view
                :class="['choice-card', { active: form.visibility === 'shared' }]"
                role="button"
                @tap="!isPartnerReadonly && setVisibility('shared')"
              >
                <line-icon name="heart" size="40rpx" />
                <text class="choice-card__title">双方可见</text>
                <text class="choice-card__desc">共同生活线索</text>
              </view>
              <view
                :class="['choice-card', { active: form.visibility === 'private' }]"
                role="button"
                @tap="!isPartnerReadonly && setVisibility('private')"
              >
                <line-icon name="settings" size="40rpx" />
                <text class="choice-card__title">仅自己可见</text>
                <text class="choice-card__desc">适合准备惊喜</text>
              </view>
            </view>

            <view class="pin-row" role="button" @tap="!isPartnerReadonly && (form.pinned = !form.pinned)">
              <view :class="['pin-check', { active: form.pinned }]">
                <line-icon v-if="form.pinned" name="heart" size="26rpx" />
              </view>
              <text>置顶这张纸条</text>
            </view>

            <view class="remind-block">
              <view class="remind-head">
                <view>
                  <text class="remind-title">提醒</text>
                  <text class="remind-hint">
                    {{ isPartnerReadonly ? '仅作者可修改提醒' : '可选。仅日期时默认当天 09:00' }}
                  </text>
                </view>
                <switch
                  :checked="reminderEnabled"
                  :color="themeStore.chrome.switchOn"
                  :disabled="isPartnerReadonly"
                  @change="toggleReminder"
                />
              </view>

              <view v-if="reminderEnabled" class="remind-fields">
                <view class="field-grid">
                  <view>
                    <text class="field-label">日期</text>
                    <picker
                      mode="date"
                      :value="form.remindDate || todayKey"
                      :disabled="isPartnerReadonly"
                      @change="changeRemindDate"
                    >
                      <view :class="['field-input', { placeholder: !form.remindDate }]">
                        {{ form.remindDate || '选择日期' }}
                      </view>
                    </picker>
                  </view>
                  <view>
                    <text class="field-label">时间</text>
                    <picker
                      mode="time"
                      :value="form.remindTime || '09:00'"
                      :disabled="isPartnerReadonly"
                      @change="changeRemindTime"
                    >
                      <view :class="['field-input', { placeholder: !form.remindTime }]">
                        {{ form.remindTime || '默认 09:00' }}
                      </view>
                    </picker>
                  </view>
                </view>
                <view
                  v-if="form.remindTime && !isPartnerReadonly"
                  class="clear-time"
                  role="button"
                  @tap="form.remindTime = null"
                >
                  清除时间，改用默认 09:00
                </view>

                <view v-if="form.visibility === 'shared'" class="audience-block">
                  <text class="field-label">提醒谁</text>
                  <view class="segmented">
                    <view
                      :class="{ active: form.remindAudience === 'self' }"
                      role="button"
                      @tap="!isPartnerReadonly && (form.remindAudience = 'self')"
                    >
                      提醒我
                    </view>
                    <view
                      :class="{ active: form.remindAudience === 'both' }"
                      role="button"
                      @tap="!isPartnerReadonly && (form.remindAudience = 'both')"
                    >
                      提醒我们
                    </view>
                  </view>
                </view>
                <text v-else class="remind-hint private">私密备忘只会提醒你自己</text>
              </view>
            </view>

            <text v-if="editorError" class="editor-error">{{ editorError }}</text>
            <view class="editor-actions">
              <view
                v-if="editing && !isPartnerReadonly"
                class="delete"
                role="button"
                @tap="remove"
              >
                删除
              </view>
              <view
                class="save"
                :class="{ disabled: isPartnerReadonly }"
                role="button"
                @tap="save"
              >
                {{ isPartnerReadonly ? '只能查看 TA 的备忘' : (editing ? '保存修改' : '收进便签') }}
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { QUERY_PREFIX, queryKeys } from '../../constants/query-keys'
import { createCoupleNote, deleteCoupleNote, listCoupleNotes, updateCoupleNote } from '../../services/couple-notes'
import {
  getNotificationTemplateConfig,
  saveNotificationSubscriptionGrant,
  type NotificationKind
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import { useSessionQueryStore } from '../../stores/session-queries'
import type { CoupleNote, CoupleNoteCategory, CoupleNoteInput, CoupleNoteRemindAudience } from '../../types/couple-note'
import { COUPLE_NOTE_CATEGORIES } from '../../types/couple-note'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const category = ref<CoupleNoteCategory | null>(null)
const search = ref('')
const queryStore = useSessionQueryStore()
const notes = ref<CoupleNote[]>(queryStore.peek<CoupleNote[]>(queryKeys.notes(category.value, search.value)) ?? [])
const loading = ref(false)
const error = ref('')
const editorOpen = ref(false)
const editing = ref<CoupleNote | null>(null)
const editorError = ref('')
const reminderEnabled = ref(false)

const form = reactive<CoupleNoteInput>({
  title: '',
  content: '',
  category: 'food',
  visibility: 'shared',
  pinned: false,
  remindDate: null,
  remindTime: null,
  remindAudience: 'self'
})

const auth = useAuthStore()
const themeStore = useThemeStore()
const currentUserId = computed(() => auth.user?.id ?? '')
const categoryLabels = COUPLE_NOTE_CATEGORIES.map(item => item.label)
const categoryIndex = computed(() => Math.max(0, COUPLE_NOTE_CATEGORIES.findIndex(item => item.key === form.category)))
const pinnedNotes = computed(() => notes.value.filter(note => note.pinned))
const regularNotes = computed(() => notes.value.filter(note => !note.pinned))
const isPartnerReadonly = computed(() => Boolean(editing.value && editing.value.authorUserId !== currentUserId.value))
const todayKey = computed(() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})

useDidShow(() => { void load() })

async function token () {
  if (!auth.accessToken) await auth.bootstrap()
  if (!auth.accessToken) throw new Error('请先登录')
  return auth.accessToken
}

async function load (force = false) {
  const key = queryKeys.notes(category.value, search.value)
  const cached = queryStore.peek<CoupleNote[]>(key)
  if (cached) notes.value = cached
  loading.value = !cached
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    notes.value = await queryStore.ensure(key, CACHE_STALE_TIME.journal, async () => listCoupleNotes(await token(), { category: category.value, search: search.value }), { force })
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

function refresh () {
  void load(true)
}

function selectCategory (value: CoupleNoteCategory | null) {
  category.value = value
  void load()
}

function openEditor (note: CoupleNote | null) {
  topUpSubscriptionsOnUserGesture()
  editing.value = note
  const has = Boolean(note?.remindDate)
  reminderEnabled.value = has
  Object.assign(form, {
    title: note?.title ?? '',
    content: note?.content ?? '',
    category: note?.category ?? 'food',
    visibility: note?.visibility ?? 'shared',
    pinned: note?.pinned ?? false,
    remindDate: note?.remindDate ?? null,
    remindTime: note?.remindTime ?? null,
    remindAudience: note?.remindAudience ?? 'self'
  })
  if (form.visibility === 'private') form.remindAudience = 'self'
  editorError.value = ''
  editorOpen.value = true
}

function closeEditor () {
  editorOpen.value = false
}

function changeCategory (event: { detail: { value: string } }) {
  form.category = COUPLE_NOTE_CATEGORIES[Number(event.detail.value)]?.key ?? 'other'
}

function setVisibility (value: CoupleNoteInput['visibility']) {
  form.visibility = value
  if (value === 'private') form.remindAudience = 'self'
}

function toggleReminder (event: { detail?: { value?: boolean } }) {
  const enabled = event.detail?.value === true
  reminderEnabled.value = enabled
  if (!enabled) {
    form.remindDate = null
    form.remindTime = null
    form.remindAudience = form.visibility === 'private' ? 'self' : (form.remindAudience ?? 'self')
    return
  }
  if (!form.remindDate) form.remindDate = todayKey.value
  if (!form.remindAudience) form.remindAudience = 'self'
  if (form.visibility === 'private') form.remindAudience = 'self'
}

function changeRemindDate (event: { detail: { value: string } }) {
  form.remindDate = String(event.detail.value || '') || null
}

function changeRemindTime (event: { detail: { value: string } }) {
  form.remindTime = String(event.detail.value || '') || null
}

function buildPayload (): CoupleNoteInput {
  const audience: CoupleNoteRemindAudience | null = reminderEnabled.value
    ? (form.visibility === 'private' ? 'self' : (form.remindAudience ?? 'self'))
    : null
  return {
    title: form.title,
    content: form.content,
    category: form.category,
    visibility: form.visibility,
    pinned: form.pinned,
    remindDate: reminderEnabled.value ? (form.remindDate || null) : null,
    remindTime: reminderEnabled.value ? (form.remindTime || null) : null,
    remindAudience: audience
  }
}

async function maybeRequestNoteSubscription () {
  try {
    const accessToken = await token()
    const config = await getNotificationTemplateConfig(accessToken, 'couple_note_reminder' as NotificationKind)
    if (!config.templateId) return
    const result = await Taro.requestSubscribeMessage({ tmplIds: [config.templateId] })
    const status = result[config.templateId]
    await saveNotificationSubscriptionGrant(
      accessToken,
      'couple_note_reminder',
      status === 'accept' ? 'accepted' : 'rejected'
    )
  } catch {
    // Template missing / user cancel should never block note save.
  }
}

async function save () {
  if (isPartnerReadonly.value) return
  if (!form.title.trim() || !form.content.trim()) {
    editorError.value = '请填写标题和内容'
    return
  }
  if (reminderEnabled.value && !form.remindDate) {
    editorError.value = '请选择提醒日期，或关闭提醒'
    return
  }
  if (editing.value && editing.value.authorUserId !== currentUserId.value) return

  try {
    const payload = buildPayload()
    if (editing.value) await updateCoupleNote(await token(), editing.value.id, payload)
    else await createCoupleNote(await token(), payload)
    if (payload.remindDate) await maybeRequestNoteSubscription()
    queryStore.invalidatePrefix(QUERY_PREFIX.notes)
    editorOpen.value = false
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  }
}

async function remove () {
  if (!editing.value || isPartnerReadonly.value) return
  const { confirm } = await Taro.showModal({ title: '删除这张备忘？', content: '删除后无法恢复。' })
  if (!confirm) return
  await deleteCoupleNote(await token(), editing.value.id)
  queryStore.invalidatePrefix(QUERY_PREFIX.notes)
  editorOpen.value = false
  await load(true)
}

function categoryLabel (value: CoupleNoteCategory) {
  return COUPLE_NOTE_CATEGORIES.find(item => item.key === value)?.label ?? '其他'
}

function hasReminder (note: CoupleNote) {
  return Boolean(note.remindDate || note.hasReminder)
}

function isOverdue (note: CoupleNote) {
  if (typeof note.reminderOverdue === 'boolean') return note.reminderOverdue
  if (!note.remindDate) return false
  const time = note.remindTime || '09:00'
  const stamp = Date.parse(`${note.remindDate}T${time}:00`)
  return Number.isFinite(stamp) ? stamp <= Date.now() : false
}

function reminderLabel (note: CoupleNote) {
  if (!note.remindDate) return ''
  if (isOverdue(note)) return '已过期'
  const [, month, day] = note.remindDate.split('-')
  const dateText = `${Number(month)}月${Number(day)}日`
  if (note.remindTime) return `${dateText} ${note.remindTime}`
  return dateText
}

function paperTone (index: number) {
  const tones = ['tone-a', 'tone-b', 'tone-c']
  return tones[index % tones.length]
}

function message (reason: unknown) {
  return reason instanceof Error ? reason.message : '操作失败，请重试'
}
</script>

<style lang="scss">
.notes-page {
  min-height: 100%;
  padding: 12rpx 28rpx calc(42rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.notes-header-add {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 20rpx 0 12rpx;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  line-height: 1;
}

.notes-header-add::after {
  border: 0;
}

.notes-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 4rpx 10rpx 20rpx;
}

.notes-heading__copy {
  min-width: 0;
  flex: 1;
}

.notes-heading__eyebrow {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.notes-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.notes-heading__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.notes-heading__petal {
  position: absolute;
  right: 0;
  top: -4rpx;
  pointer-events: none;
}

.notes-toolbar {
  position: relative;
  padding: 34rpx 20rpx 18rpx;
  margin-bottom: 22rpx;
  overflow: hidden;
}

.notes-toolbar__tape {
  position: absolute;
  right: 10rpx;
  top: 8rpx;
  opacity: 0.34;
  pointer-events: none;
}

.notes-search {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-height: 76rpx;
  padding: 0 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.notes-search__input {
  min-width: 0;
  flex: 1;
  height: 72rpx;
  font-size: 24rpx;
}

.notes-filters {
  margin-top: 14rpx;
  white-space: nowrap;
}

.notes-filters__row {
  display: inline-flex;
  gap: 10rpx;
  padding-right: 8rpx;
}

.notes-filter {
  flex: 0 0 auto;
  min-width: 0;
  height: 60rpx;
  padding: 0 22rpx;
  border: 2rpx solid transparent;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.55);
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 56rpx;
  box-shadow: 0 4rpx 0 rgba(155, 65, 95, 0.05);
}

.notes-filter--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 68rpx 26rpx 42rpx;
  color: var(--text-secondary);
  text-align: center;
}

.state-title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.state-desc {
  max-width: 460rpx;
  font-size: 22rpx;
  line-height: 1.55;
}

.state-action {
  margin-top: 8rpx;
  padding: 14rpx 34rpx;
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  background: var(--primary);
  box-shadow: 3rpx 5rpx 0 var(--brand-shadow);
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
}

.notes-wall {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.wall-section {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.section-head {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 0 8rpx;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.section-head.muted {
  color: var(--text-secondary);
  font-weight: 700;
}

.note-card {
  position: relative;
  width: 100%;
  padding: 34rpx 22rpx 18rpx;
  overflow: hidden;
  color: var(--text);
  text-align: left;
  box-shadow: 4rpx 8rpx 0 rgba(155, 65, 95, 0.06);
}

.note-card.tone-a {
  background: #fffdf9;
}

.note-card.tone-b {
  background: var(--paper-warm);
}

.note-card.tone-c {
  background: var(--primary-bg);
}

.note-card.tilt {
  transform: rotate(0.35deg);
}

.note-card.overdue {
  box-shadow:
    inset 0 0 0 2rpx var(--danger-bg),
    4rpx 8rpx 0 rgba(155, 65, 95, 0.06);
}

.note-card__tape {
  position: absolute;
  left: 50%;
  top: -10rpx;
  z-index: 2;
  transform: translateX(-50%) rotate(-4deg);
  opacity: 0.72;
  pointer-events: none;
}

.note-card__deco {
  position: absolute;
  right: 10rpx;
  top: 10rpx;
  opacity: 0.28;
  pointer-events: none;
}

.note-meta,
.note-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.note-tag {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
}

.visibility {
  display: flex;
  align-items: center;
  gap: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.note-title {
  display: block;
  margin-top: 12rpx;
  font-size: 30rpx;
  font-weight: 800;
  line-height: 1.3;
}

.note-content {
  display: -webkit-box;
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.note-foot {
  margin-top: 16rpx;
}

.note-author {
  flex-shrink: 0;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.remind-chip {
  display: inline-flex;
  max-width: 68%;
  align-items: center;
  gap: 6rpx;
  padding: 6rpx 14rpx;
  border: 2rpx solid var(--border);
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.7);
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
}

.remind-chip.overdue {
  border-color: var(--danger);
  background: var(--danger-bg);
  color: var(--danger);
}

.overlay {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(57, 35, 44, 0.28);
}

.editor {
  width: 100%;
  max-height: 91vh;
  overflow-y: auto;
  box-sizing: border-box;
}

.editor-paper {
  position: relative;
  width: 100%;
  padding: 42rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));
  overflow: hidden;
  border-radius: 22rpx 22rpx 0 0;
  background: var(--paper);
  box-shadow: 0 -10rpx 30rpx rgba(57, 35, 44, 0.12);
  box-sizing: border-box;
}

.editor-deco {
  position: absolute;
  right: -18rpx;
  top: 10rpx;
  opacity: 0.22;
  pointer-events: none;
}

.editor-head {
  position: relative;
  z-index: 1;
  display: flex;
  min-height: 76rpx;
  align-items: flex-start;
  justify-content: space-between;
}

.editor-eyebrow {
  display: block;
  color: var(--primary);
  font-size: 18rpx;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.editor-title {
  display: block;
  margin-top: 3rpx;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.editor-close {
  position: absolute;
  z-index: 3;
  right: -12rpx;
  top: -16rpx;
  display: flex;
  width: 82rpx;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  line-height: 1;
}

.editor-divider {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 6rpx 0 4rpx;
}

.editor-divider::before,
.editor-divider::after {
  content: '';
  flex: 1;
  border-top: 2rpx dashed var(--border);
}

.editor-divider image {
  margin: 0 10rpx;
}

.field-label {
  display: block;
  margin: 18rpx 0 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.4;
}

.field-input,
.field-textarea {
  width: 100%;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
  color: var(--text);
  font-size: 25rpx;
}

.field-input {
  height: 82rpx;
  padding: 0 20rpx;
  line-height: 82rpx;
}

input.field-input {
  line-height: normal;
}

.field-input.placeholder {
  color: var(--text-tertiary);
}

.field-textarea {
  height: 150rpx;
  min-height: 150rpx;
  padding: 18rpx 20rpx;
  line-height: 1.5;
}

.field-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14rpx;
}

.choice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12rpx;
}

.choice-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 4rpx;
  padding: 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  background: var(--paper-warm);
  color: var(--text);
}

.choice-card.active {
  border-style: solid;
  border-color: var(--primary);
  background: var(--primary-bg);
}

.choice-card__title {
  font-size: 24rpx;
  font-weight: 700;
}

.choice-card__desc {
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.pin-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 20rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.pin-check {
  display: flex;
  width: 38rpx;
  height: 38rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 10rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.pin-check.active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.remind-block {
  margin-top: 22rpx;
  padding: 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 12rpx 24rpx 18rpx 14rpx;
  background: rgba(255, 253, 249, 0.9);
}

.remind-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.remind-title {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.remind-hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.4;
}

.remind-hint.private {
  margin-top: 12rpx;
}

.remind-fields {
  margin-top: 4rpx;
}

.clear-time {
  margin-top: 12rpx;
  color: var(--primary);
  font-size: 21rpx;
  font-weight: 700;
}

.audience-block {
  margin-top: 4rpx;
}

.segmented {
  display: grid;
  height: 82rpx;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  box-sizing: border-box;
}

.segmented > view {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  padding: 0 8rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1;
  box-sizing: border-box;
}

.segmented > view + view {
  border-left: 2rpx dashed var(--border);
}

.segmented > view.active {
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.editor-error {
  display: block;
  margin-top: 14rpx;
  color: var(--danger);
  font-size: 22rpx;
}

.editor-actions {
  display: flex;
  gap: 12rpx;
  margin-top: 24rpx;
}

.editor-actions > view {
  display: flex;
  height: 78rpx;
  align-items: center;
  justify-content: center;
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  font-size: 23rpx;
  line-height: 1;
  box-sizing: border-box;
}

.editor-actions .delete {
  flex: 1;
  background: var(--gray-bg);
  color: var(--danger);
}

.editor-actions .save {
  flex: 2;
  background: var(--primary);
  box-shadow: 3rpx 5rpx 0 var(--brand-shadow);
  color: #fff;
  font-weight: 700;
}

.editor-actions .save.disabled {
  opacity: 0.65;
}

@media (max-width: 360px) {
  .notes-page {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }

  .editor-paper {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }
}
</style>
