<template>
  <page-shell show-back back-title="纪念日">
    <template #headerAction>
      <button class="ann-header-add" aria-label="添加纪念日" @tap="openEditor(null)">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>
    <view class="ann-page">
      <view class="ann-heading">
        <line-icon name="calendar-date" size="96rpx" />
        <view class="ann-heading__copy">
          <text class="ann-heading__eyebrow">SPECIAL DAYS</text>
          <text class="ann-heading__title">我们的纪念日</text>
          <text class="ann-heading__desc">把想一起记住的日子收成一页手帐</text>
        </view>
        <line-icon class="ann-heading__petal" name="deco-petal" size="42rpx" />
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
          <line-icon class="ann-featured__tape" name="deco-journal-tape" size="108rpx" />
          <line-icon class="ann-featured__deco" name="deco-corner" size="118rpx" />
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
          v-for="(item, index) in items"
          :key="item.id"
          class="ann-ticket journal-card"
          :class="[rowStateClass(item), { 'ann-ticket--tilt': index % 2 === 1 }]"
          @tap="openEditor(item)"
        >
          <view class="washi-strip" />
          <line-icon
            class="ann-ticket__deco"
            :name="index % 2 === 0 ? 'deco-petal' : 'heart'"
            size="42rpx"
          />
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
    <template #floating><view v-if="editorOpen" class="overlay" @tap="closeEditor"><view class="editor" @tap.stop><view class="editor-paper"><view class="washi-strip" /><line-icon class="editor-deco" name="deco-corner" size="122rpx" /><view class="editor-head"><view><text class="editor-eyebrow">SPECIAL DAY</text><text class="editor-title">{{ editing ? '编辑纪念日' : '收藏新日子' }}</text></view><view class="editor-close" role="button" aria-label="关闭" @tap="closeEditor"><line-icon name="close" size="48rpx" /></view></view><view class="editor-divider"><line-icon name="deco-petal" size="30rpx" /></view><text class="field-label">名称</text><input v-model="form.title" class="field-input" maxlength="80" placeholder="例如：我们在一起" /><text class="field-label">日期</text><picker mode="date" :value="form.eventDate" @change="changeDate"><view :class="['field-input', { placeholder: !form.eventDate }]">{{ form.eventDate || '选择日期' }}</view></picker><view class="field-grid"><view><text class="field-label">分类</text><input v-model="form.category" class="field-input" maxlength="32" placeholder="例如：我们" /></view><view><text class="field-label">重复</text><view class="segmented"><view :class="{ active: form.recurrence === 'yearly' }" role="button" @tap="form.recurrence = 'yearly'">每年</view><view :class="{ active: form.recurrence === 'once' }" role="button" @tap="form.recurrence = 'once'">一次</view></view></view></view><text class="field-label">说明</text><textarea v-model="form.description" class="field-textarea" maxlength="500" placeholder="写下一点属于这天的故事" /><text v-if="editorError" class="editor-error">{{ editorError }}</text><view class="editor-actions"><view v-if="editing" class="delete" role="button" @tap="remove">删除</view><view class="save" role="button" @tap="save">{{ editing ? '保存修改' : '收藏这一天' }}</view></view></view></view></view></template>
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

.ann-heading__eyebrow {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.ann-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.ann-heading__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.ann-heading__petal {
  position: absolute;
  right: 0;
  top: -4rpx;
  opacity: 0.72;
  pointer-events: none;
}

.ann-header-add {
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

.ann-header-add::after,
.ann-featured::after,
.ann-ticket::after {
  border: 0;
}

.editor-eyebrow {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 68rpx 24rpx 42rpx;
  color: var(--text-secondary);
  text-align: center;
}

.state button {
  padding: 12rpx 30rpx;
  border: 0;
  background: var(--primary);
  color: #fff;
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
  padding: 34rpx 28rpx 28rpx;
  border: 2rpx solid var(--primary);
  background: var(--primary-bg);
  color: var(--text);
  text-align: left;
  box-sizing: border-box;
}

.ann-featured.is-today {
  box-shadow: 0 8rpx 22rpx rgba(155, 65, 95, 0.12);
}

.ann-featured__tape {
  position: absolute;
  left: 24rpx;
  top: -10rpx;
  opacity: 0.78;
  transform: rotate(-8deg);
  pointer-events: none;
}

.ann-featured__deco {
  position: absolute;
  right: -10rpx;
  top: 8rpx;
  opacity: 0.28;
  pointer-events: none;
}

.ann-featured__eyebrow {
  position: relative;
  z-index: 1;
  display: block;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.ann-featured__body {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 12rpx;
}

.ann-featured__main {
  min-width: 0;
}

.ann-featured__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 800;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-featured__meta {
  display: block;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-featured__countdown {
  display: block;
  margin-top: 14rpx;
  color: var(--primary);
  font-size: 30rpx;
  font-weight: 900;
  line-height: 1.35;
  letter-spacing: 0.01em;
}

.ann-featured.is-today .ann-featured__countdown {
  font-size: 28rpx;
}

.ann-featured__desc {
  display: -webkit-box;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 20rpx;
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
  padding: 22rpx 22rpx 20rpx;
  color: var(--text);
  text-align: left;
  box-sizing: border-box;
}

.ann-ticket--tilt {
  transform: rotate(0.2deg);
}

.ann-ticket.is-today {
  border: 2rpx solid var(--primary);
  background: var(--primary-bg);
}

.ann-ticket.is-soon {
  border: 2rpx dashed var(--primary);
}

.ann-ticket.is-past {
  opacity: 0.78;
}

.ann-ticket__deco {
  position: absolute;
  right: 14rpx;
  top: 14rpx;
  opacity: 0.28;
  pointer-events: none;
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
  border: 2rpx dashed var(--border);
  border-radius: 12rpx 18rpx 14rpx 10rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.ann-ticket.is-today .ann-ticket__stamp,
.ann-ticket.is-soon .ann-ticket__stamp {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.ann-ticket.is-past .ann-ticket__stamp {
  border-color: var(--border);
  background: var(--gray-bg);
}

.ann-ticket__month {
  color: var(--text-secondary);
  font-size: 18rpx;
  font-weight: 700;
  line-height: 1;
}

.ann-ticket__day {
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 900;
  line-height: 1.1;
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
  padding-right: 36rpx;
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
  font-weight: 800;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-ticket__countdown {
  display: block;
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 800;
  line-height: 1.35;
}

.ann-ticket.is-today .ann-ticket__countdown {
  font-size: 23rpx;
}

.ann-ticket.is-past .ann-ticket__countdown {
  color: var(--text-secondary);
  font-weight: 700;
}

.ann-ticket__tags,
.ann-ticket__since {
  min-width: 0;
  color: var(--text-secondary);
  font-size: 19rpx;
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
}

.ann-ticket__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 19rpx;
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
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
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
  font-size: 21rpx;
  line-height: 1;
  box-sizing: border-box;
}

.segmented > view + view {
  border-left: 2rpx dashed var(--border);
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
  border: 2rpx dashed var(--border);
  border-radius: 12rpx 20rpx 16rpx 10rpx;
}

.offsets > view.active {
  border-color: var(--primary);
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
