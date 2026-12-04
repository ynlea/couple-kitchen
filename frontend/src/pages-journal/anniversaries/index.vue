<template>
  <page-shell show-back back-title="纪念日">
    <template #headerAction>
      <button class="ann-header-add" aria-label="添加纪念日" @tap="openEditor(null)">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>
    <view class="ann-page">
      <view class="ann-heading">
        <line-icon name="calendar-date" size="92rpx" />
        <view class="ann-heading__copy">
          <text class="ann-heading__title">我们的纪念日</text>
          <text class="ann-heading__desc">把想一起记住的日子收成一页手帐</text>
        </view>
      </view>

      <view v-if="loading" class="state journal-card"><view class="washi-strip" /><line-icon name="calendar-date" size="72rpx" /><text>正在翻纪念日</text></view>
      <view v-else-if="error" class="state journal-card"><view class="washi-strip" /><line-icon name="info" size="72rpx" /><text>{{ error }}</text><button @tap="refresh">重试</button></view>
      <view v-else-if="!items.length" class="state journal-card"><view class="washi-strip" /><line-icon name="heart" size="76rpx" /><text class="state-title">还没有纪念日</text><text class="state-desc">从第一次见面、在一起或下一次旅行开始</text></view>
      <view v-else class="ann-list">
        <button
          v-if="featuredItem"
          class="ann-featured journal-card"
          :class="rowStateClass(featuredItem)"
          @tap="openEditor(featuredItem)"
        >
          <view class="washi-strip" />
          <line-icon class="ann-featured__tape" name="deco-journal-tape" size="104rpx" />
          <text class="ann-featured__eyebrow">{{ featuredEyebrow(featuredItem) }}</text>
          <view class="ann-featured__body">
            <view class="ann-featured__main">
              <text class="ann-featured__title">{{ featuredItem.title }}</text>
              <text class="ann-featured__meta">
                {{ formatCompactDate(featuredDate(featuredItem)) }} · {{ featuredItem.category }} · {{ recurrenceLabel(featuredItem) }}
              </text>
              <text class="ann-featured__countdown">{{ countdownSentence(featuredItem) }}</text>
              <text v-if="featuredItem.description" class="ann-featured__desc">{{ featuredItem.description }}</text>
            </view>
          </view>
        </button>

        <button
          v-for="item in items"
          :key="item.id"
          class="ann-ticket journal-card"
          :class="rowStateClass(item)"
          @tap="openEditor(item)"
        >
          <view class="washi-strip" />
          <view class="ann-ticket__stamp">
            <text class="ann-ticket__month">{{ dateStamp(item).month }}</text>
            <text class="ann-ticket__day">{{ dateStamp(item).day }}</text>
          </view>
          <view class="ann-ticket__body">
            <view class="ann-ticket__row">
              <text class="ann-ticket__title">{{ item.title }}</text>
            </view>
            <text class="ann-ticket__countdown">{{ countdownSentence(item) }}</text>
            <view class="ann-ticket__row ann-ticket__row--sub">
              <text class="ann-ticket__tags">{{ item.category }} · {{ recurrenceLabel(item) }}</text>
              <text class="ann-ticket__since">相伴 {{ item.daysSince }} 天</text>
            </view>
            <text v-if="item.description" class="ann-ticket__desc">{{ item.description }}</text>
          </view>
        </button>
      </view>
    </view>
    <template #floating><view v-if="editorOpen" class="overlay" @tap="closeEditor"><view class="editor" @tap.stop><view class="editor-paper"><view class="washi-strip" /><view class="editor-head"><view><text class="editor-title">{{ editing ? '编辑纪念日' : '收藏新日子' }}</text></view><view class="editor-close" role="button" aria-label="关闭" @tap="closeEditor"><line-icon name="close" size="42rpx" /></view></view><view class="editor-divider" /><text class="field-label">名称</text><input v-model="form.title" class="field-input" maxlength="80" placeholder="例如：我们在一起" /><text class="field-label">日期</text><picker mode="date" :value="form.eventDate" @change="changeDate"><view :class="['field-input', { placeholder: !form.eventDate }]">{{ form.eventDate || '选择日期' }}</view></picker><view class="field-grid"><view><text class="field-label">分类</text><input v-model="form.category" class="field-input" maxlength="32" placeholder="例如：我们" /></view><view><text class="field-label">重复</text><view class="segmented"><view :class="{ active: form.recurrence === 'yearly' }" role="button" @tap="form.recurrence = 'yearly'">每年</view><view :class="{ active: form.recurrence === 'once' }" role="button" @tap="form.recurrence = 'once'">一次</view></view></view></view><text class="field-label">说明</text><textarea v-model="form.description" class="field-textarea" maxlength="500" placeholder="写下一点属于这天的故事" /><text v-if="editorError" class="editor-error">{{ editorError }}</text><view class="editor-actions"><view v-if="editing" class="delete" role="button" @tap="remove">删除</view><view class="save" role="button" @tap="save">{{ editing ? '保存修改' : '收藏这一天' }}</view></view></view></view></view></template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { queryKeys } from '../../constants/query-keys'
import { createAnniversary, deleteAnniversary, listAnniversaries, updateAnniversary } from '../../services/anniversaries'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import type { Anniversary, AnniversaryInput } from '../../types/anniversary'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const queryStore = useSessionQueryStore()
const items = ref<Anniversary[]>(queryStore.peek<Anniversary[]>(queryKeys.anniversaries()) ?? [])
const loading = ref(false)
const error = ref('')
const editorOpen = ref(false)
const editing = ref<Anniversary | null>(null)
const editorError = ref('')
const auth = useAuthStore()
const form = reactive<AnniversaryInput>({
  title: '',
  description: '',
  category: '我们',
  eventDate: '',
  recurrence: 'yearly',
  reminderOffsets: [30, 7, 1, 0],
  reminderEnabled: true,
})

const featuredItem = computed(() =>
  items.value.find((item) => !(item.recurrence === 'once' && item.daysUntil < 0)) ?? null,
)

useDidShow(() => { void load() })

async function token () {
  if (!auth.accessToken) await auth.bootstrap()
  if (!auth.accessToken) throw new Error('请先登录')
  return auth.accessToken
}

async function load (force = false) {
  const key = queryKeys.anniversaries()
  const cached = queryStore.peek<Anniversary[]>(key)
  if (cached) items.value = sortAnniversaries(cached)
  loading.value = !cached
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    const anniversaries = await queryStore.ensure(key, CACHE_STALE_TIME.journal, async () => listAnniversaries(await token()), { force })
    items.value = sortAnniversaries(anniversaries)
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

function refresh () {
  void load(true)
}

function openEditor (item: Anniversary | null) {
  topUpSubscriptionsOnUserGesture()
  editing.value = item
  Object.assign(form, {
    title: item?.title ?? '',
    description: item?.description ?? '',
    category: item?.category ?? '我们',
    eventDate: item?.eventDate.slice(0, 10) ?? '',
    recurrence: item?.recurrence ?? 'yearly',
    reminderOffsets: item?.reminderOffsets.slice() ?? [30, 7, 1, 0],
    reminderEnabled: item?.reminderEnabled ?? true,
  })
  editorError.value = ''
  editorOpen.value = true
}

function closeEditor () {
  editorOpen.value = false
}

function changeDate (event: { detail: { value: string } }) {
  form.eventDate = event.detail.value
}

async function save () {
  if (!form.title.trim() || !form.category.trim() || !form.eventDate) {
    editorError.value = '请填写名称、分类和日期'
    return
  }
  topUpSubscriptionsOnUserGesture()
  try {
    editing.value
      ? await updateAnniversary(await token(), editing.value, form)
      : await createAnniversary(await token(), form)
    queryStore.invalidate(queryKeys.anniversaries())
    editorOpen.value = false
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  }
}

async function remove () {
  if (!editing.value) return
  const { confirm } = await Taro.showModal({ title: '删除纪念日？', content: '删除后会停止未来提醒。' })
  if (!confirm) return
  await deleteAnniversary(await token(), editing.value)
  queryStore.invalidate(queryKeys.anniversaries())
  editorOpen.value = false
  await load(true)
}

function formatCompactDate (value: string) {
  return `${value.slice(0, 4)}.${value.slice(5, 7)}.${value.slice(8, 10)}`
}

function isPastOnce (item: Anniversary) {
  return item.recurrence === 'once' && item.daysUntil < 0
}

function recurrenceLabel (item: Anniversary) {
  return item.recurrence === 'yearly' ? '每年' : '一次'
}

function featuredDate (item: Anniversary) {
  return item.nextOccurrenceDate || item.eventDate
}

function featuredEyebrow (item: Anniversary) {
  return item.daysUntil === 0 ? '就是今天' : '下一场'
}

function countdownTargetLabel (item: Anniversary) {
  return item.title.trim() || '这个日子'
}

function countdownSentence (item: Anniversary) {
  const target = countdownTargetLabel(item)
  if (item.daysUntil === 0) return `今天就是${target}`
  if (isPastOnce(item)) return `距${target}已过去 ${Math.abs(item.daysUntil)} 天`
  return `距${target}剩余 ${item.daysUntil} 天`
}

function dateStamp (item: Anniversary) {
  const source = isPastOnce(item) ? item.eventDate : (item.nextOccurrenceDate || item.eventDate)
  return {
    month: source.slice(5, 7),
    day: source.slice(8, 10),
  }
}

function rowStateClass (item: Anniversary) {
  if (item.daysUntil === 0) return 'is-today'
  if (isPastOnce(item)) return 'is-past'
  if (item.daysUntil > 0 && item.daysUntil <= 7) return 'is-soon'
  return ''
}

function countdownRank (item: Anniversary) {
  return isPastOnce(item) ? 1_000_000 + Math.abs(item.daysUntil) : item.daysUntil
}

function sortAnniversaries (values: Anniversary[]) {
  return values.slice().sort((left, right) => countdownRank(left) - countdownRank(right))
}

function message (reason: unknown) {
  return reason instanceof Error ? reason.message : '操作失败，请重试'
}
</script>

<style lang="scss">
.ann-page {
  min-height: 100%;
  padding: 12rpx 32rpx calc(42rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.ann-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 4rpx 10rpx 20rpx;
}

.ann-heading__copy {
  min-width: 0;
  flex: 1;
}

.ann-heading__title {
  display: block;
  color: var(--text);
  font-size: 36rpx;
  font-weight: 700;
}

.ann-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.ann-header-add {
  display: flex;
  width: 72rpx;
  height: 72rpx;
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

.ann-header-add::after,
.ann-featured::after,
.ann-ticket::after,
.state button::after {
  border: 0;
}

.state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 60rpx 24rpx 42rpx;
  color: var(--text-secondary);
  text-align: center;
}

.state button {
  padding: 14rpx 34rpx;
  border: 0;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.state-title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.state-desc {
  font-size: 22rpx;
}

.ann-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.ann-featured {
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 36rpx 28rpx 28rpx;
  border: 2rpx solid var(--border-strong);
  background: var(--primary-bg);
  color: var(--text);
  text-align: left;
  box-sizing: border-box;
}

.ann-featured.is-today {
  box-shadow: var(--card-shadow);
}

.ann-featured__tape {
  position: absolute;
  left: 24rpx;
  top: -10rpx;
  opacity: 0.72;
  transform: rotate(-6deg);
  pointer-events: none;
}

.ann-featured__eyebrow {
  position: relative;
  z-index: 1;
  display: block;
  color: var(--primary);
  font-size: 21rpx;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.ann-featured__body {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 10rpx;
}

.ann-featured__main {
  min-width: 0;
}

.ann-featured__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-featured__meta {
  display: block;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-family: var(--font-num);
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-featured__countdown {
  display: block;
  margin-top: 14rpx;
  color: var(--primary);
  font-size: 30rpx;
  font-weight: 700;
  font-family: var(--font-num);
  line-height: 1.35;
}

.ann-featured.is-today .ann-featured__countdown {
  font-size: 28rpx;
}

.ann-featured__desc {
  display: -webkit-box;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 21rpx;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.ann-ticket {
  position: relative;
  display: flex;
  width: 100%;
  align-items: stretch;
  gap: 18rpx;
  overflow: hidden;
  padding: 22rpx;
  color: var(--text);
  text-align: left;
  box-sizing: border-box;
}

.ann-ticket.is-today {
  border: 2rpx solid var(--border-strong);
  background: var(--primary-bg);
}

.ann-ticket.is-soon {
  border: 2rpx dashed var(--border-strong);
}

.ann-ticket.is-past {
  opacity: 0.78;
}

.ann-ticket__stamp {
  position: relative;
  z-index: 1;
  display: flex;
  width: 88rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  padding: 12rpx 8rpx;
  border: 2rpx dashed var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.ann-ticket.is-today .ann-ticket__stamp,
.ann-ticket.is-soon .ann-ticket__stamp {
  border-color: var(--border-strong);
  background: var(--primary-bg);
}

.ann-ticket.is-past .ann-ticket__stamp {
  border-color: var(--border-soft);
  background: var(--gray-bg);
}

.ann-ticket__month {
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
  font-family: var(--font-num);
  line-height: 1;
}

.ann-ticket__day {
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 700;
  font-family: var(--font-num);
  line-height: 1.15;
}

.ann-ticket.is-past .ann-ticket__day {
  color: var(--text-secondary);
}

.ann-ticket__body {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6rpx;
}

.ann-ticket__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
}

.ann-ticket__row--sub {
  align-items: center;
}

.ann-ticket__title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-ticket__countdown {
  display: block;
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-num);
  line-height: 1.35;
}

.ann-ticket.is-today .ann-ticket__countdown {
  font-size: 23rpx;
}

.ann-ticket.is-past .ann-ticket__countdown {
  color: var(--text-secondary);
  font-weight: 600;
}

.ann-ticket__tags,
.ann-ticket__since {
  min-width: 0;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.3;
}

.ann-ticket__tags {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-ticket__since {
  flex-shrink: 0;
  font-family: var(--font-num);
}

.ann-ticket__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.overlay {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: var(--overlay);
  animation: sheet-fade-in 0.2s ease-out;
}

.editor {
  width: 100%;
  max-height: 91vh;
  overflow-y: auto;
  box-sizing: border-box;
  animation: sheet-slide-up 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.editor-paper {
  position: relative;
  width: 100%;
  padding: 32rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));
  overflow: hidden;
  border-radius: 32rpx 32rpx 0 0;
  background: var(--card);
  box-shadow: var(--card-shadow);
  box-sizing: border-box;
}

.editor-head {
  position: relative;
  z-index: 1;
  display: flex;
  min-height: 60rpx;
  align-items: center;
  justify-content: space-between;
}

.editor-title {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.editor-close {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  line-height: 1;
}

.editor-divider {
  height: 0;
  margin: 14rpx 0 4rpx;
  border-top: 2rpx dashed var(--border-soft);
}

.field-label {
  display: block;
  margin: 18rpx 0 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.4;
}

.field-input,
.field-textarea {
  width: 100%;
  border: 2rpx solid var(--border-soft);
  border-radius: 16rpx;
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
  height: 130rpx;
  min-height: 130rpx;
  padding: 18rpx 20rpx;
  line-height: 1.5;
}

.field-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14rpx;
}

.segmented {
  display: grid;
  height: 82rpx;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 2rpx solid var(--border-soft);
  border-radius: 16rpx;
  box-sizing: border-box;
}

.segmented > view,
.offsets > view {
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
  border-left: 2rpx solid var(--border-soft);
}

.segmented > view.active,
.offsets > view.active {
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.offsets {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9rpx;
}

.offsets > view {
  height: 68rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 999rpx;
}

.offsets > view.active {
  border-color: var(--border-strong);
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
  height: 80rpx;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  font-size: 25rpx;
  font-weight: 600;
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
  box-shadow: var(--cta-shadow);
  color: #fff;
}

@media (max-width: 360px) {
  .ann-page {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }

  .ann-featured,
  .ann-ticket {
    padding-right: 18rpx;
    padding-left: 18rpx;
  }

  .ann-ticket__stamp {
    width: 78rpx;
  }

  .ann-featured__countdown {
    font-size: 26rpx;
  }

  .ann-ticket__countdown {
    font-size: 22rpx;
  }

  .editor-paper {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }
}
</style>
