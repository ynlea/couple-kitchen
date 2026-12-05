<template>
  <page-shell show-back back-title="小事备忘录">
    <template #headerAction>
      <button
        class="notes-header-add"
        hover-class="notes-btn--pressed"
        aria-label="记下一件小事"
        @tap="openEditor(null)"
      >
        <line-icon name="plus" size="42rpx" />
      </button>
    </template>

    <view class="notes-page">
      <!-- 顶部概览 -->
      <view class="notes-heading">
        <view class="notes-heading__icon">
          <line-icon name="note" size="64rpx" />
        </view>
        <view class="notes-heading__copy">
          <text class="notes-heading__title">记住关于你的事</text>
          <text class="notes-heading__desc">
            {{ notes.length > 0 ? `已收集 ${notes.length} 张小纸条 · 置顶 ${pinnedNotes.length} 张` : '喜欢的味道、重要尺寸，也可以藏一份惊喜' }}
          </text>
        </view>
      </view>

      <!-- 搜索 + 分类 + 快捷状态筛选 -->
      <view class="notes-toolbar journal-card">
        <view class="washi-strip" />
        <view class="notes-search">
          <line-icon name="search" size="30rpx" />
          <input
            v-model="search"
            class="notes-search__input"
            placeholder="搜索备忘标题或内容"
            confirm-type="search"
            @confirm="load"
          />
          <view
            v-if="search"
            class="notes-search__clear"
            aria-label="清空搜索"
            role="button"
            @tap="clearSearch"
          >
            <line-icon name="close" size="22rpx" />
          </view>
        </view>

        <scroll-view class="notes-filters" :scroll-x="true" :show-scrollbar="false">
          <view class="notes-filters__row">
            <button
              :class="['notes-filter', { 'notes-filter--active': !category }]"
              @tap="selectCategory(null)"
            >
              全部分类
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

        <!-- 快捷状态过滤：全部 / 有提醒 / 仅自己 -->
        <view class="notes-quick-tabs">
          <button
            :class="['notes-quick-tab', { 'notes-quick-tab--active': quickScope === 'all' }]"
            @tap="selectQuickScope('all')"
          >
            全部 ({{ notes.length }})
          </button>
          <button
            :class="['notes-quick-tab', { 'notes-quick-tab--active': quickScope === 'reminder' }]"
            @tap="selectQuickScope('reminder')"
          >
            有提醒 ({{ reminderNotesCount }})
          </button>
          <button
            :class="['notes-quick-tab', { 'notes-quick-tab--active': quickScope === 'private' }]"
            @tap="selectQuickScope('private')"
          >
            仅自己 ({{ privateNotesCount }})
          </button>
        </view>
      </view>

      <!-- 状态态 -->
      <view v-if="loading" class="notes-state journal-card">
        <view class="washi-strip" />
        <line-icon name="note" size="72rpx" />
        <text class="notes-state__title">正在整理小纸条…</text>
      </view>

      <view v-else-if="error" class="notes-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="notes-state__title">{{ error }}</text>
        <button class="notes-state__action" @tap="refresh">重试</button>
      </view>

      <view v-else-if="!notes.length" class="notes-state journal-card">
        <view class="washi-strip" />
        <line-icon name="gift" size="78rpx" />
        <text class="notes-state__title">还没有写下小事</text>
        <text class="notes-state__desc">下一次注意到 TA 的喜好或尺码，就收进这里</text>
        <button class="notes-state__action" @tap="openEditor(null)">写第一张便签</button>
      </view>

      <view v-else-if="!filteredNotes.length" class="notes-state journal-card">
        <view class="washi-strip" />
        <line-icon name="deco-petal" size="68rpx" />
        <text class="notes-state__title">这个筛选下暂时没有便签</text>
        <button class="notes-state__action notes-state__action--soft" @tap="selectQuickScope('all')">
          查看全部
        </button>
      </view>

      <!-- 单列便签墙 -->
      <view v-else class="notes-wall">
        <view v-if="visiblePinnedNotes.length" class="wall-section">
          <view class="section-head">
            <line-icon name="deco-journal-tape" size="34rpx" />
            <text>置顶便签 · {{ visiblePinnedNotes.length }}</text>
          </view>

          <view
            v-for="(note, index) in visiblePinnedNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index), { 'note-card--overdue': isOverdue(note) }]"
            hover-class="note-card--pressed"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />
            <line-icon v-if="index === 0" class="note-card__tape" name="deco-journal-tape" size="88rpx" />

            <view class="note-meta">
              <view class="note-meta__left">
                <text class="note-tag">{{ categoryLabel(note.category) }}</text>
                <view :class="['visibility', { 'visibility--private': note.visibility === 'private' }]">
                  <line-icon :name="note.visibility === 'private' ? 'password-lock' : 'heart'" size="22rpx" />
                  <text>{{ note.visibility === 'private' ? '仅自己' : '双方可见' }}</text>
                </view>
              </view>
              <button
                v-if="note.authorUserId === currentUserId"
                class="note-pin-btn note-pin-btn--active"
                hover-class="notes-btn--pressed"
                :disabled="pinningNoteId === note.id"
                @tap.stop="quickTogglePin(note)"
              >
                已置顶
              </button>
            </view>

            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>

            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { 'remind-chip--overdue': isOverdue(note) }]">
                <line-icon name="clock" size="24rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <view v-else />
              <text class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </view>
        </view>

        <view v-if="visibleRegularNotes.length" class="wall-section">
          <view v-if="visiblePinnedNotes.length" class="section-head section-head--muted">
            <line-icon name="note" size="30rpx" />
            <text>其他便签 · {{ visibleRegularNotes.length }}</text>
          </view>

          <view
            v-for="(note, index) in visibleRegularNotes"
            :key="note.id"
            :class="['note-card', 'journal-card', paperTone(index + visiblePinnedNotes.length), { 'note-card--overdue': isOverdue(note) }]"
            hover-class="note-card--pressed"
            @tap="openEditor(note)"
          >
            <view class="washi-strip" />

            <view class="note-meta">
              <view class="note-meta__left">
                <text class="note-tag">{{ categoryLabel(note.category) }}</text>
                <view :class="['visibility', { 'visibility--private': note.visibility === 'private' }]">
                  <line-icon :name="note.visibility === 'private' ? 'password-lock' : 'heart'" size="22rpx" />
                  <text>{{ note.visibility === 'private' ? '仅自己' : '双方可见' }}</text>
                </view>
              </view>
              <button
                v-if="note.authorUserId === currentUserId"
                class="note-pin-btn"
                hover-class="notes-btn--pressed"
                :disabled="pinningNoteId === note.id"
                @tap.stop="quickTogglePin(note)"
              >
                置顶
              </button>
            </view>

            <text class="note-title">{{ note.title }}</text>
            <text class="note-content">{{ note.content }}</text>

            <view class="note-foot">
              <view v-if="hasReminder(note)" :class="['remind-chip', { 'remind-chip--overdue': isOverdue(note) }]">
                <line-icon name="clock" size="24rpx" />
                <text>{{ reminderLabel(note) }}</text>
              </view>
              <view v-else />
              <text class="note-author">{{ note.authorUserId === currentUserId ? '我写的' : 'TA 写的' }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 统一全局弹窗（TA 写的采用居中信笺阅读卡；自己写的采用贴底自适应抽屉） -->
    <template #floating>
      <app-bottom-sheet
        :open="editorOpen"
        :title="sheetTitle"
        :description="sheetDescription"
        icon="note"
        :variant="isPartnerReadonly ? 'center' : 'sheet'"
        :content-key="`${isPartnerReadonly ? 'read' : 'edit'}-${reminderEnabled ? 1 : 0}`"
        :busy="isSaving"
        @close="requestCloseEditor"
      >
        <!-- 对方写的便签：温馨阅读视图 + 一键复制 -->
        <view v-if="isPartnerReadonly && editing" class="note-reader">
          <view class="note-reader__card">
            <view class="note-reader__pills">
              <text class="note-tag">{{ categoryLabel(editing.category) }}</text>
              <text class="note-reader__badge">TA 写的 · 双方可见</text>
              <view v-if="hasReminder(editing)" :class="['remind-chip', { 'remind-chip--overdue': isOverdue(editing) }]">
                <line-icon name="clock" size="22rpx" />
                <text>{{ reminderLabel(editing) }}</text>
              </view>
            </view>

            <text class="note-reader__title">{{ editing.title }}</text>
            <text class="note-reader__body" user-select="true">{{ editing.content }}</text>
          </view>
          <text class="note-reader__hint">这张纸条由 TA 记录，仅作者可编辑或修改提醒。</text>
        </view>

        <!-- 自己新建/编辑便签 -->
        <view v-else class="note-sheet">
          <view class="note-sheet-group">
            <text class="note-sheet-group__title">便签内容</text>
            <view class="note-field">
              <text class="note-field__label">标题</text>
              <input
                v-model="form.title"
                class="note-field__input"
                maxlength="80"
                placeholder="例如：咖啡不要加糖、鞋码 37"
              />
            </view>
            <view class="note-field">
              <text class="note-field__label">具体细节</text>
              <textarea
                v-model="form.content"
                class="note-field__textarea"
                maxlength="2000"
                placeholder="把想记住的小细节写在这里"
              />
            </view>
          </view>

          <!-- 分类直点胶囊 -->
          <view class="note-sheet-group">
            <text class="note-sheet-group__title">分类标签</text>
            <view class="note-cat-chips">
              <button
                v-for="item in COUPLE_NOTE_CATEGORIES"
                :key="item.key"
                :class="['note-cat-chip', { 'note-cat-chip--active': form.category === item.key }]"
                hover-class="notes-btn--pressed"
                @tap="selectFormCategory(item.key)"
              >
                {{ item.label }}
              </button>
            </view>
          </view>

          <!-- 可见范围与置顶 -->
          <view class="note-sheet-group">
            <text class="note-sheet-group__title">可见范围与置顶</text>
            <view class="choice-grid">
              <view
                :class="['choice-card', { 'choice-card--active': form.visibility === 'shared' }]"
                role="button"
                @tap="setVisibility('shared')"
              >
                <line-icon name="heart" size="36rpx" />
                <text class="choice-card__title">双方可见</text>
                <text class="choice-card__desc">共享生活线索</text>
              </view>
              <view
                :class="['choice-card', { 'choice-card--active': form.visibility === 'private' }]"
                role="button"
                @tap="setVisibility('private')"
              >
                <line-icon name="password-lock" size="36rpx" />
                <text class="choice-card__title">仅自己可见</text>
                <text class="choice-card__desc">适合藏小惊喜</text>
              </view>
            </view>

            <view class="note-switch-row">
              <view class="note-switch-row__copy">
                <text class="note-switch-row__title">置顶这张纸条</text>
                <text class="note-switch-row__sub">置顶后会固定展示在便签墙最上方</text>
              </view>
              <switch
                :checked="form.pinned"
                :color="themeStore.chrome.switchOn"
                @change="togglePinnedSwitch"
              />
            </view>
          </view>

          <!-- 微信提醒设置 -->
          <view class="note-sheet-group">
            <view class="note-switch-row note-switch-row--plain">
              <view class="note-switch-row__copy">
                <text class="note-sheet-group__title note-sheet-group__title--inline">设置到期提醒</text>
                <text class="note-switch-row__sub">可选；只填日期时默认当天 09:00 发送</text>
              </view>
              <switch
                :checked="reminderEnabled"
                :color="themeStore.chrome.switchOn"
                @change="toggleReminder"
              />
            </view>

            <view v-if="reminderEnabled" class="remind-fields">
              <view class="remind-grid">
                <view class="note-field">
                  <text class="note-field__label">提醒日期</text>
                  <picker
                    mode="date"
                    :value="form.remindDate || todayKey"
                    @change="changeRemindDate"
                  >
                    <view :class="['note-field__picker', { 'note-field__picker--empty': !form.remindDate }]">
                      <text>{{ form.remindDate || '选择日期' }}</text>
                      <line-icon name="calendar-date" size="26rpx" />
                    </view>
                  </picker>
                </view>
                <view class="note-field">
                  <text class="note-field__label">提醒时间</text>
                  <picker
                    mode="time"
                    :value="form.remindTime || '09:00'"
                    @change="changeRemindTime"
                  >
                    <view :class="['note-field__picker', { 'note-field__picker--empty': !form.remindTime }]">
                      <text>{{ form.remindTime || '默认 09:00' }}</text>
                      <line-icon name="clock" size="26rpx" />
                    </view>
                  </picker>
                </view>
              </view>

              <button
                v-if="form.remindTime"
                class="clear-time"
                @tap="clearRemindTime"
              >
                清除时间，改回默认 09:00
              </button>

              <view v-if="form.visibility === 'shared'" class="note-field">
                <text class="note-field__label">提醒对象</text>
                <view class="note-segmented">
                  <view
                    :class="['note-segmented__item', { 'note-segmented__item--active': form.remindAudience === 'self' }]"
                    role="button"
                    @tap="selectAudience('self')"
                  >
                    只提醒我
                  </view>
                  <view
                    :class="['note-segmented__item', { 'note-segmented__item--active': form.remindAudience === 'both' }]"
                    role="button"
                    @tap="selectAudience('both')"
                  >
                    提醒我们俩
                  </view>
                </view>
              </view>
              <text v-else class="remind-private-note">私密备忘只会提醒你自己</text>
            </view>
          </view>
        </view>

        <template #footer>
          <template v-if="isPartnerReadonly && editing">
            <view class="note-sheet-actions">
              <button
                class="note-sheet-btn note-sheet-btn--save"
                hover-class="notes-btn--pressed"
                @tap="copyPartnerNote"
              >
                复制便签内容
              </button>
            </view>
          </template>

          <template v-else>
            <text v-if="editorError" class="note-sheet-error">{{ editorError }}</text>
            <view class="note-sheet-actions">
              <button
                v-if="editing"
                class="note-sheet-btn note-sheet-btn--delete"
                hover-class="notes-btn--pressed"
                :disabled="isSaving"
                @tap="remove"
              >
                删除
              </button>
              <button
                class="note-sheet-btn note-sheet-btn--save"
                hover-class="notes-btn--pressed"
                :disabled="isSaving"
                @tap="save"
              >
                {{ isSaving ? '保存中…' : (editing ? '保存修改' : '收进便签') }}
              </button>
            </view>
          </template>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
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
import { useSessionQueryStore } from '../../stores/session-queries'
import { useThemeStore } from '../../stores/theme'
import type { CoupleNote, CoupleNoteCategory, CoupleNoteInput, CoupleNoteRemindAudience } from '../../types/couple-note'
import { COUPLE_NOTE_CATEGORIES } from '../../types/couple-note'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type QuickScope = 'all' | 'reminder' | 'private'

const category = ref<CoupleNoteCategory | null>(null)
const quickScope = ref<QuickScope>('all')
const search = ref('')
const queryStore = useSessionQueryStore()
const notes = ref<CoupleNote[]>(queryStore.peek<CoupleNote[]>(queryKeys.notes(category.value, search.value)) ?? [])
const loading = ref(false)
const error = ref('')
const editorOpen = ref(false)
const editing = ref<CoupleNote | null>(null)
const isSaving = ref(false)
const pinningNoteId = ref<string | null>(null)
const editorError = ref('')
const reminderEnabled = ref(false)
const initialSnapshot = ref('')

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
const pinnedNotes = computed(() => notes.value.filter(note => note.pinned))
const reminderNotesCount = computed(() => notes.value.filter(hasReminder).length)
const privateNotesCount = computed(() => notes.value.filter(note => note.visibility === 'private').length)

const filteredNotes = computed(() => {
  if (quickScope.value === 'reminder') return notes.value.filter(hasReminder)
  if (quickScope.value === 'private') return notes.value.filter(note => note.visibility === 'private')
  return notes.value
})
const visiblePinnedNotes = computed(() => filteredNotes.value.filter(note => note.pinned))
const visibleRegularNotes = computed(() => filteredNotes.value.filter(note => !note.pinned))
const isPartnerReadonly = computed(() => Boolean(editing.value && editing.value.authorUserId !== currentUserId.value))
const sheetTitle = computed(() => {
  if (isPartnerReadonly.value) return 'TA 留下的纸条'
  return editing.value ? '编辑小事' : '写一张新便签'
})
const sheetDescription = computed(() => {
  if (isPartnerReadonly.value) return '支持一键复制内容，方便买东西或核对细节'
  return '可设置仅自己可见，也能在需要时定时提醒'
})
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
    notes.value = await queryStore.ensure(
      key,
      CACHE_STALE_TIME.journal,
      async () => listCoupleNotes(await token(), { category: category.value, search: search.value }),
      { force }
    )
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
  triggerLightHaptic()
  category.value = value
  void load()
}

function selectQuickScope (scope: QuickScope) {
  if (quickScope.value === scope) return
  triggerLightHaptic()
  quickScope.value = scope
}

function clearSearch () {
  triggerLightHaptic()
  search.value = ''
  void load()
}

function snapshotForm () {
  return JSON.stringify({
    ...buildPayload(),
    reminderEnabled: reminderEnabled.value
  })
}

function openEditor (note: CoupleNote | null) {
  triggerLightHaptic()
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
  initialSnapshot.value = snapshotForm()
  editorOpen.value = true
}

async function requestCloseEditor () {
  if (isSaving.value) return
  if (!isPartnerReadonly.value && snapshotForm() !== initialSnapshot.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存的改动？',
      content: '这张小纸条的改动尚未保存，关闭后不会保留。',
      confirmText: '放弃',
      confirmColor: themeStore.chrome.danger
    })
    if (!confirm) return
  }
  editorOpen.value = false
}

function selectFormCategory (value: CoupleNoteCategory) {
  triggerLightHaptic()
  form.category = value
}

function setVisibility (value: CoupleNoteInput['visibility']) {
  triggerLightHaptic()
  form.visibility = value
  if (value === 'private') form.remindAudience = 'self'
}

function togglePinnedSwitch (event: { detail?: { value?: boolean } }) {
  triggerLightHaptic()
  form.pinned = event.detail?.value === true
}

function toggleReminder (event: { detail?: { value?: boolean } }) {
  triggerLightHaptic()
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

function clearRemindTime () {
  triggerLightHaptic()
  form.remindTime = null
}

function selectAudience (audience: CoupleNoteRemindAudience) {
  triggerLightHaptic()
  form.remindAudience = audience
}

function copyPartnerNote () {
  if (!editing.value) return
  triggerLightHaptic()
  const text = `${editing.value.title}\n${editing.value.content}`.trim()
  void Taro.setClipboardData({
    data: text,
    success: () => {
      Taro.showToast({ title: '已复制便签内容', icon: 'success' })
    }
  })
}

async function quickTogglePin (note: CoupleNote) {
  if (pinningNoteId.value || note.authorUserId !== currentUserId.value) return
  triggerLightHaptic()
  pinningNoteId.value = note.id
  try {
    await updateCoupleNote(await token(), note.id, {
      title: note.title,
      content: note.content,
      category: note.category,
      visibility: note.visibility,
      pinned: !note.pinned,
      remindDate: note.remindDate ?? null,
      remindTime: note.remindTime ?? null,
      remindAudience: note.remindAudience ?? null
    })
    queryStore.invalidatePrefix(QUERY_PREFIX.notes)
    await load(true)
    Taro.showToast({ title: note.pinned ? '已取消置顶' : '已置顶便签', icon: 'none' })
  } catch (reason) {
    Taro.showToast({ title: message(reason), icon: 'none' })
  } finally {
    pinningNoteId.value = null
  }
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
    // 模板未配置或用户取消不阻塞保存
  }
}

async function save () {
  if (isPartnerReadonly.value || isSaving.value) return
  if (!form.title.trim() || !form.content.trim()) {
    editorError.value = '请填写标题和具体内容'
    return
  }
  if (reminderEnabled.value && !form.remindDate) {
    editorError.value = '请选择提醒日期，或关闭提醒开关'
    return
  }
  if (editing.value && editing.value.authorUserId !== currentUserId.value) return

  isSaving.value = true
  editorError.value = ''
  try {
    const payload = buildPayload()
    const isEditing = Boolean(editing.value)
    if (editing.value) await updateCoupleNote(await token(), editing.value.id, payload)
    else await createCoupleNote(await token(), payload)
    if (payload.remindDate) await maybeRequestNoteSubscription()
    queryStore.invalidatePrefix(QUERY_PREFIX.notes)
    editorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: isEditing ? '已保存修改' : '已收进便签', icon: 'success' })
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  } finally {
    isSaving.value = false
  }
}

async function remove () {
  if (!editing.value || isPartnerReadonly.value || isSaving.value) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '删除这张备忘？',
    content: '删除后无法恢复，如有提醒也会停止发送。',
    confirmText: '确认删除',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  isSaving.value = true
  editorError.value = ''
  try {
    await deleteCoupleNote(await token(), editing.value.id)
    queryStore.invalidatePrefix(QUERY_PREFIX.notes)
    editorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: '已删除便签', icon: 'none' })
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  } finally {
    isSaving.value = false
  }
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
  padding: 12rpx 28rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.notes-header-add {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 18rpx 0 12rpx;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  line-height: 1;
}

.notes-header-add::after,
.notes-filter::after,
.notes-quick-tab::after,
.notes-state__action::after,
.note-pin-btn::after,
.note-cat-chip::after,
.clear-time::after,
.note-sheet-btn::after {
  border: 0;
}

.notes-btn--pressed {
  transform: scale(0.96);
  opacity: 0.9;
}

.notes-heading {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 6rpx 6rpx 18rpx;
}

.notes-heading__icon {
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 100%);
  box-shadow: var(--card-shadow-sm);
}

.notes-heading__copy {
  min-width: 0;
  flex: 1;
}

.notes-heading__title {
  display: block;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
}

.notes-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.notes-toolbar {
  position: relative;
  overflow: hidden;
  padding: 20rpx 20rpx 18rpx;
  border: 1rpx solid var(--border-soft);
}

.notes-search {
  position: relative;
  z-index: 2;
  display: flex;
  height: 70rpx;
  align-items: center;
  gap: 12rpx;
  padding: 0 18rpx 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
}

.notes-search__input {
  min-width: 0;
  flex: 1;
  color: var(--text);
  font-size: 24rpx;
}

.notes-search__clear {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.notes-filters {
  position: relative;
  z-index: 2;
  width: 100%;
  margin-top: 14rpx;
  white-space: nowrap;
}

.notes-filters__row {
  display: inline-flex;
  gap: 10rpx;
  padding: 2rpx 0;
}

.notes-filter {
  display: inline-flex;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.notes-filter--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.notes-quick-tabs {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8rpx;
  margin-top: 14rpx;
  padding: 6rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.notes-quick-tab {
  display: flex;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 8rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.notes-quick-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.notes-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  margin-top: 20rpx;
  padding: 62rpx 28rpx 48rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.notes-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.notes-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.notes-state__action {
  display: flex;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin-top: 6rpx;
  padding: 0 34rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.notes-state__action--soft {
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: none;
}

.notes-wall {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  margin-top: 22rpx;
}

.wall-section {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.section-head {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 0 6rpx;
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.section-head--muted {
  color: var(--text-secondary);
}

.note-card {
  position: relative;
  overflow: hidden;
  padding: 24rpx 24rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.note-card.tone-a {
  background: var(--card);
}

.note-card.tone-b {
  background: var(--paper);
}

.note-card.tone-c {
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 68%);
}

.note-card--overdue {
  border-color: var(--danger);
}

.note-card--pressed {
  transform: scale(0.99);
  opacity: 0.94;
}

.note-card__tape {
  position: absolute;
  top: -12rpx;
  left: 24rpx;
  opacity: 0.68;
  transform: rotate(-6deg);
  pointer-events: none;
}

.note-meta {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.note-meta__left {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.note-tag {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.visibility {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
}

.visibility--private {
  background: var(--gray-bg);
  color: var(--text-tertiary);
}

.note-pin-btn {
  display: flex;
  height: 44rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-tertiary);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1;
}

.note-pin-btn--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.note-title {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 14rpx;
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.35;
}

.note-content {
  position: relative;
  z-index: 2;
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
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 16rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.remind-chip {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 700;
}

.remind-chip--overdue {
  background: var(--danger-bg);
  color: var(--danger);
}

.note-author {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

/* 对方纸条阅读卡 */
.note-reader {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.note-reader__card {
  padding: 26rpx 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.note-reader__pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}

.note-reader__badge {
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
}

.note-reader__title {
  display: block;
  margin-top: 18rpx;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.35;
}

.note-reader__body {
  display: block;
  margin-top: 14rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
  line-height: 1.7;
  white-space: pre-wrap;
}

.note-reader__hint {
  padding: 0 6rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

/* 编辑器表单 */
.note-sheet {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.note-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.note-sheet-group__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.note-sheet-group__title--inline {
  display: block;
}

.note-field {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.note-field__label {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.note-field__input,
.note-field__picker,
.note-field__textarea {
  width: 100%;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  box-sizing: border-box;
  color: var(--text);
  font-size: 25rpx;
}

.note-field__input {
  height: 78rpx;
  padding: 0 20rpx;
}

.note-field__textarea {
  height: 160rpx;
  min-height: 160rpx;
  padding: 18rpx 20rpx;
  line-height: 1.55;
}

.note-field__picker {
  display: flex;
  height: 76rpx;
  align-items: center;
  justify-content: space-between;
  padding: 0 18rpx;
  font-family: var(--font-num);
  font-weight: 600;
}

.note-field__picker--empty {
  color: var(--text-tertiary);
  font-family: var(--font-body);
  font-weight: 400;
}

.note-cat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.note-cat-chip {
  display: flex;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.note-cat-chip--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.choice-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.choice-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 18rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
  text-align: center;
}

.choice-card--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.choice-card__title {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.choice-card--active .choice-card__title {
  color: var(--primary-strong);
}

.choice-card__desc {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.note-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.note-switch-row--plain {
  padding-top: 0;
  border-top: 0;
}

.note-switch-row__copy {
  flex: 1;
  min-width: 0;
}

.note-switch-row__title {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.note-switch-row__sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.remind-fields {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding-top: 6rpx;
}

.remind-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.clear-time {
  align-self: flex-start;
  height: 46rpx;
  margin: 0;
  padding: 0 18rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 46rpx;
}

.note-segmented {
  display: grid;
  height: 72rpx;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
}

.note-segmented__item {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 500;
}

.note-segmented__item + .note-segmented__item {
  border-left: 1rpx solid var(--border-soft);
}

.note-segmented__item--active {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.remind-private-note {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.note-sheet-error {
  display: block;
  margin-bottom: 12rpx;
  color: var(--danger);
  font-size: 22rpx;
}

.note-sheet-actions {
  display: flex;
  gap: 14rpx;
}

.note-sheet-btn {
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

.note-sheet-btn--delete {
  flex: 1;
  border: 1rpx solid var(--border-soft);
  background: var(--danger-bg);
  color: var(--danger);
}

.note-sheet-btn--save {
  flex: 2;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.note-sheet-btn[disabled] {
  opacity: 0.56;
  box-shadow: none;
}
</style>
