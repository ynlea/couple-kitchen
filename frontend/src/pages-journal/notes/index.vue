<template>
  <page-shell show-back back-title="小事备忘录">
    <view class="notes-page">
      <view class="notes-heading">
        <line-icon name="note" size="94rpx" />
        <view>
          <text class="eyebrow">LITTLE THINGS</text>
          <text class="title">记住关于你的事</text>
          <text class="desc">喜欢的味道、重要尺寸，也可以藏一份惊喜</text>
        </view>
        <line-icon class="heading-petal" name="sakura-petal" size="42rpx" />
      </view>

      <view class="notes-toolbar journal-card">
        <view class="washi-strip" />
        <view class="notes-search">
          <line-icon name="search" size="36rpx" />
          <input v-model="search" placeholder="搜索备忘" confirm-type="search" @confirm="load" />
        </view>
        <scroll-view :scroll-x="true" class="category-scroll">
          <view class="category-row">
            <button :class="['category', { active: !category }]" @tap="selectCategory(null)">全部</button>
            <button
              v-for="item in COUPLE_NOTE_CATEGORIES"
              :key="item.key"
              :class="['category', { active: category === item.key }]"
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
        <button @tap="load">重试</button>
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
            <line-icon name="heart" size="28rpx" />
            <text>置顶便签</text>
          </view>
          <button
            v-for="(note, index) in pinnedNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index), { overdue: isOverdue(note) }]"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />
            <line-icon class="note-corner" name="sakura-corner" size="88rpx" />
            <view class="note-meta">
              <text>{{ categoryLabel(note.category) }}</text>
              <view class="visibility">
                <line-icon :name="note.visibility === 'private' ? 'settings' : 'heart'" size="30rpx" />
                <text>{{ note.visibility === 'private' ? '仅自己可见' : '双方可见' }}</text>
              </view>
            </view>
            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>
            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { overdue: isOverdue(note) }]">
                <line-icon name="clock" size="28rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <text v-else />
              <text>{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </button>
        </view>

        <view v-if="regularNotes.length" class="wall-section">
          <view v-if="pinnedNotes.length" class="section-head muted">
            <line-icon name="note" size="28rpx" />
            <text>其他便签</text>
          </view>
          <button
            v-for="(note, index) in regularNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index + pinnedNotes.length), { overdue: isOverdue(note) }]"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />
            <view class="note-meta">
              <text>{{ categoryLabel(note.category) }}</text>
              <view class="visibility">
                <line-icon :name="note.visibility === 'private' ? 'settings' : 'heart'" size="30rpx" />
                <text>{{ note.visibility === 'private' ? '仅自己可见' : '双方可见' }}</text>
              </view>
            </view>
            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>
            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { overdue: isOverdue(note) }]">
                <line-icon name="clock" size="28rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <text v-else />
              <text>{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </button>
        </view>
      </view>

      <button class="note-add" @tap="openEditor(null)">
        <line-icon name="plus" size="38rpx" />
        <text>记下一件小事</text>
      </button>
    </view>

    <template #floating>
      <view v-if="editorOpen" class="overlay" @tap="closeEditor">
        <view class="editor journal-card" @tap.stop>
          <view class="washi-strip" />
          <view class="editor-head">
            <text>{{ isPartnerReadonly ? '查看小事' : (editing ? '编辑小事' : '新备忘') }}</text>
            <button @tap="closeEditor"><line-icon name="close" size="34rpx" /></button>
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
          <picker :range="categoryLabels" :value="categoryIndex" :disabled="isPartnerReadonly" @change="changeCategory">
            <view class="field-input">{{ categoryLabel(form.category) }}</view>
          </picker>

          <text class="field-label">谁可以看见</text>
          <view class="visibility-options">
            <button
              :class="{ selected: form.visibility === 'shared' }"
              :disabled="isPartnerReadonly"
              @tap="setVisibility('shared')"
            >
              <line-icon name="heart" size="42rpx" />
              <text>双方可见</text>
              <small>适合共同生活线索</small>
            </button>
            <button
              :class="{ selected: form.visibility === 'private' }"
              :disabled="isPartnerReadonly"
              @tap="setVisibility('private')"
            >
              <line-icon name="settings" size="42rpx" />
              <text>仅自己可见</text>
              <small>适合准备惊喜</small>
            </button>
          </view>

          <label class="pin-row">
            <checkbox
              :checked="form.pinned"
              color="#d76689"
              :disabled="isPartnerReadonly"
              @tap="!isPartnerReadonly && (form.pinned = !form.pinned)"
            />
            <text>置顶这张纸条</text>
          </label>

          <view class="remind-block">
            <view class="remind-head">
              <view>
                <text class="field-label tight">提醒</text>
                <text class="remind-hint">
                  {{ isPartnerReadonly ? '仅作者可修改提醒' : '可选。仅日期时默认当天 09:00' }}
                </text>
              </view>
              <switch
                :checked="reminderEnabled"
                color="#d76689"
                :disabled="isPartnerReadonly"
                @change="toggleReminder"
              />
            </view>

            <view v-if="reminderEnabled" class="remind-fields">
              <text class="field-label">日期</text>
              <picker
                mode="date"
                :value="form.remindDate || todayKey"
                :disabled="isPartnerReadonly"
                @change="changeRemindDate"
              >
                <view :class="['field-input', { placeholder: !form.remindDate }]">
                  {{ form.remindDate || '选择提醒日期' }}
                </view>
              </picker>

              <text class="field-label">时间（可选）</text>
              <view class="time-row">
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
                <button
                  v-if="form.remindTime && !isPartnerReadonly"
                  class="clear-time"
                  @tap="form.remindTime = null"
                >
                  清除时间
                </button>
              </view>

              <view v-if="form.visibility === 'shared'" class="audience-block">
                <text class="field-label">提醒谁</text>
                <view class="segmented">
                  <view
                    :class="{ active: form.remindAudience === 'self' }"
                    @tap="!isPartnerReadonly && (form.remindAudience = 'self')"
                  >
                    提醒我
                  </view>
                  <view
                    :class="{ active: form.remindAudience === 'both' }"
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
            <button v-if="editing && !isPartnerReadonly" class="delete" @tap="remove">删除</button>
            <button class="save" :disabled="isPartnerReadonly" @tap="save">
              {{ isPartnerReadonly ? '只能查看 TA 的备忘' : '保存' }}
            </button>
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
import { createCoupleNote, deleteCoupleNote, listCoupleNotes, updateCoupleNote } from '../../services/couple-notes'
import {
  getNotificationTemplateConfig,
  saveNotificationSubscriptionGrant,
  type NotificationKind
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import type { CoupleNote, CoupleNoteCategory, CoupleNoteInput, CoupleNoteRemindAudience } from '../../types/couple-note'
import { COUPLE_NOTE_CATEGORIES } from '../../types/couple-note'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const notes = ref<CoupleNote[]>([])
const category = ref<CoupleNoteCategory | null>(null)
const search = ref('')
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

async function load () {
  loading.value = true
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    notes.value = await listCoupleNotes(await token(), { category: category.value, search: search.value })
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

function selectCategory (value: CoupleNoteCategory | null) {
  category.value = value
  void load()
}

function openEditor (note: CoupleNote | null) {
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
    editorOpen.value = false
    await load()
  } catch (reason) {
    editorError.value = message(reason)
  }
}

async function remove () {
  if (!editing.value) return
  const { confirm } = await Taro.showModal({ title: '删除这张备忘？', content: '删除后无法恢复。' })
  if (!confirm) return
  await deleteCoupleNote(await token(), editing.value.id)
  editorOpen.value = false
  await load()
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
  padding: 12rpx 28rpx calc(132rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.notes-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 4rpx 10rpx 20rpx;
}

.notes-heading > view { min-width: 0; flex: 1; }
.eyebrow { display: block; color: var(--primary); font-size: 19rpx; font-weight: 700; }
.title { display: block; color: var(--text); font-size: 38rpx; font-weight: 800; }
.desc { display: block; margin-top: 4rpx; color: var(--text-secondary); font-size: 22rpx; }
.heading-petal { position: absolute; right: 0; top: -4rpx; pointer-events: none; }

.notes-toolbar {
  position: relative;
  padding: 34rpx 20rpx 12rpx;
  margin-bottom: 22rpx;
  overflow: hidden;
}

.notes-search {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 8rpx 20rpx 16rpx 10rpx;
  background: var(--paper-warm);
}

.notes-search input { min-width: 0; flex: 1; font-size: 24rpx; }
.category-scroll { margin-top: 10rpx; white-space: nowrap; }
.category-row { display: inline-flex; gap: 6rpx; }
.category {
  padding: 11rpx 18rpx;
  border: 0;
  border-bottom: 4rpx solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 22rpx;
}
.category.active { border-bottom-color: var(--primary); color: var(--primary); font-weight: 700; }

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
.state button { padding: 12rpx 28rpx; border: 0; background: var(--primary); color: #fff; }
.state-title { color: var(--text); font-size: 28rpx; font-weight: 700; }
.state-desc { font-size: 22rpx; }

.notes-wall { display: flex; flex-direction: column; gap: 28rpx; }
.wall-section { display: flex; flex-direction: column; gap: 18rpx; }
.section-head {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 0 8rpx;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
}
.section-head.muted { color: var(--text-secondary); }

.note-card {
  position: relative;
  width: 100%;
  padding: 36rpx 24rpx 20rpx;
  overflow: hidden;
  color: var(--text);
  text-align: left;
}
.note-card.tone-a { background: var(--paper); }
.note-card.tone-b { background: var(--paper-warm); transform: rotate(.35deg); }
.note-card.tone-c { background: var(--primary-bg); transform: rotate(-.3deg); }
.note-card.overdue { box-shadow: inset 0 0 0 2rpx rgba(201, 72, 93, .28); }
.note-corner {
  position: absolute;
  right: 8rpx;
  top: 8rpx;
  opacity: .35;
  pointer-events: none;
}

.note-meta,
.note-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  color: var(--primary);
  font-size: 20rpx;
}
.visibility { display: flex; align-items: center; gap: 6rpx; color: var(--text-secondary); }
.note-title { display: block; margin-top: 10rpx; font-size: 29rpx; font-weight: 800; }
.note-content {
  display: -webkit-box;
  margin-top: 7rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.note-foot { margin-top: 14rpx; color: var(--text-tertiary); }
.foot-muted { color: var(--text-tertiary); }

.remind-chip {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  max-width: 70%;
  padding: 6rpx 12rpx;
  border-radius: 999rpx;
  background: rgba(215, 102, 137, .12);
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
}
.remind-chip.overdue {
  background: rgba(201, 72, 93, .12);
  color: #c1485d;
}

.note-add {
  position: fixed;
  z-index: 30;
  left: 50%;
  bottom: calc(24rpx + env(safe-area-inset-bottom));
  display: flex;
  width: 340rpx;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  transform: translateX(-50%);
  border: 0;
  border-radius: 12rpx 28rpx 22rpx 14rpx;
  background: var(--primary);
  box-shadow: 0 10rpx 28rpx rgba(155, 65, 95, .24);
  color: #fff;
  font-size: 25rpx;
  font-weight: 700;
}

.overlay {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(57, 35, 44, .36);
}

.editor {
  position: relative;
  width: 100%;
  max-height: 88vh;
  padding: 42rpx 28rpx calc(26rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
  border-radius: 18rpx 18rpx 0 0;
  box-sizing: border-box;
}

.editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--text);
  font-size: 31rpx;
  font-weight: 800;
}
.editor-head button { width: 60rpx; height: 60rpx; border: 0; background: transparent; }

.field-label {
  display: block;
  margin: 18rpx 0 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
}
.field-label.tight { margin-top: 0; margin-bottom: 4rpx; }

.field-input,
.field-textarea {
  width: 100%;
  padding: 16rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 18rpx 14rpx 10rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
  color: var(--text);
  font-size: 24rpx;
}
.field-input.placeholder { color: var(--text-tertiary); }
.field-textarea { min-height: 150rpx; }

.visibility-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.visibility-options button {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 4rpx;
  padding: 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 8rpx 18rpx 14rpx 10rpx;
  background: var(--paper);
  color: var(--text);
  text-align: left;
}
.visibility-options button.selected { border-color: var(--primary); background: var(--primary-bg); }
.visibility-options small { color: var(--text-tertiary); font-size: 19rpx; }

.pin-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-top: 18rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.remind-block {
  margin-top: 20rpx;
  padding: 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 10rpx 20rpx 16rpx 12rpx;
  background: var(--paper);
}
.remind-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.remind-hint {
  display: block;
  color: var(--text-tertiary);
  font-size: 20rpx;
}
.remind-hint.private { margin-top: 12rpx; }
.remind-fields { margin-top: 8rpx; }
.time-row { display: flex; gap: 10rpx; align-items: center; }
.time-row .field-input { flex: 1; }
.clear-time {
  flex: 0 0 auto;
  height: 72rpx;
  padding: 0 18rpx;
  border: 0;
  border-radius: 8rpx 16rpx 12rpx 8rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 22rpx;
}
.audience-block { margin-top: 4rpx; }
.segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10rpx;
}
.segmented > view {
  padding: 16rpx 12rpx;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 16rpx 12rpx 8rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
  text-align: center;
  font-size: 23rpx;
}
.segmented > view.active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.editor-error { display: block; margin-top: 12rpx; color: #d94761; font-size: 22rpx; }
.editor-actions { display: flex; gap: 12rpx; margin-top: 22rpx; }
.editor-actions button {
  height: 76rpx;
  border: 0;
  border-radius: 8rpx 20rpx 16rpx 10rpx;
  font-size: 23rpx;
}
.editor-actions .delete { flex: 1; background: var(--gray-bg); color: #c1485d; }
.editor-actions .save { flex: 2; background: var(--primary); color: #fff; font-weight: 700; }
.editor-actions .save[disabled] { opacity: .65; }
</style>
