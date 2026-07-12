<template>
  <page-shell show-back back-title="纪念日">
    <template #headerAction>
      <button class="ann-header-add" aria-label="添加纪念日" @tap="openEditor(null)">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>
    <view class="ann-page">
      <view v-if="loading" class="state journal-card"><view class="washi-strip" /><line-icon name="calendar-date" size="72rpx" /><text>正在翻纪念日</text></view>
      <view v-else-if="error" class="state journal-card"><view class="washi-strip" /><line-icon name="info" size="72rpx" /><text>{{ error }}</text><button @tap="load">重试</button></view>
      <view v-else-if="!items.length" class="state journal-card"><view class="washi-strip" /><line-icon name="heart" size="76rpx" /><text class="state-title">还没有纪念日</text><text class="state-desc">从第一次见面、在一起或下一次旅行开始</text></view>
      <view v-else class="ann-list">
        <button v-for="(item, index) in items" :key="item.id" class="ann-card journal-card" @tap="openEditor(item)">
          <view class="washi-strip" />
          <line-icon class="ann-card__deco" :name="index % 2 === 0 ? 'sakura-petal' : 'heart'" size="46rpx" />
          <view class="ann-card__head">
            <text class="ann-card__title">{{ item.title }}</text>
            <text class="ann-card__badge">{{ item.recurrence === 'yearly' ? '每年' : '一次' }}</text>
          </view>
          <view class="ann-card__stats">
            <text class="ann-card__stat">相伴 <text class="ann-card__number">{{ item.daysSince }}</text> 天</text>
            <text class="ann-card__divider">|</text>
            <text class="ann-card__stat">{{ countdownLabel(item) }} <text class="ann-card__number">{{ Math.abs(item.daysUntil) }}</text> 天</text>
          </view>
          <view class="ann-card__info">
            <text>{{ formatCompactDate(item.eventDate) }} · {{ item.category }}</text>
            <text>{{ item.reminderEnabled ? reminderLabel(item.reminderOffsets) : '提醒关闭' }}</text>
          </view>
          <text v-if="item.description" class="ann-card__desc">{{ item.description }}</text>
        </button>
      </view>
    </view>
    <template #floating><view v-if="editorOpen" class="overlay" @tap="closeEditor"><view class="editor" @tap.stop><view class="editor-paper"><view class="washi-strip" /><line-icon class="editor-deco" name="sakura-corner" size="122rpx" /><view class="editor-head"><view><text class="editor-eyebrow">SPECIAL DAY</text><text class="editor-title">{{ editing ? '编辑纪念日' : '收藏新日子' }}</text></view><view class="editor-close" role="button" aria-label="关闭" @tap="closeEditor"><line-icon name="close" size="48rpx" /></view></view><view class="editor-divider"><line-icon name="sakura-petal" size="30rpx" /></view><text class="field-label">名称</text><input v-model="form.title" class="field-input" maxlength="80" placeholder="例如：我们在一起" /><text class="field-label">日期</text><picker mode="date" :value="form.eventDate" @change="changeDate"><view :class="['field-input', { placeholder: !form.eventDate }]">{{ form.eventDate || '选择日期' }}</view></picker><view class="field-grid"><view><text class="field-label">分类</text><input v-model="form.category" class="field-input" maxlength="32" placeholder="例如：我们" /></view><view><text class="field-label">重复</text><view class="segmented"><view :class="{ active: form.recurrence === 'yearly' }" role="button" @tap="form.recurrence = 'yearly'">每年</view><view :class="{ active: form.recurrence === 'once' }" role="button" @tap="form.recurrence = 'once'">一次</view></view></view></view><text class="field-label">说明</text><textarea v-model="form.description" class="field-textarea" maxlength="500" placeholder="写下一点属于这天的故事" /><text class="field-label">应用内提前提醒</text><view class="offsets"><view v-for="offset in [30,7,1,0]" :key="offset" :class="{ active: form.reminderOffsets.includes(offset) }" role="button" @tap="toggleOffset(offset)">{{ offset === 0 ? '当天' : `${offset}天` }}</view></view><text v-if="editorError" class="editor-error">{{ editorError }}</text><view class="editor-actions"><view v-if="editing" class="delete" role="button" @tap="remove">删除</view><view class="save" role="button" @tap="save">{{ editing ? '保存修改' : '收藏这一天' }}</view></view></view></view></view></template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { createAnniversary, deleteAnniversary, listAnniversaries, updateAnniversary } from '../../services/anniversaries'
import { useAuthStore } from '../../stores/auth'
import type { Anniversary, AnniversaryInput } from '../../types/anniversary'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const items = ref<Anniversary[]>([]); const loading = ref(false); const error = ref(''); const editorOpen = ref(false); const editing = ref<Anniversary | null>(null); const editorError = ref(''); const auth = useAuthStore()
const form = reactive<AnniversaryInput>({ title: '', description: '', category: '我们', eventDate: '', recurrence: 'yearly', reminderOffsets: [30,7,1,0], reminderEnabled: true })
useDidShow(() => { void load() })
async function token () { if (!auth.accessToken) await auth.bootstrap(); if (!auth.accessToken) throw new Error('请先登录'); return auth.accessToken }
async function load () { loading.value = true; error.value = ''; try { if (!await ensureMainPageAccess()) return; const anniversaries = await listAnniversaries(await token()); items.value = anniversaries.sort((left, right) => countdownRank(left) - countdownRank(right)) } catch (reason) { error.value = message(reason) } finally { loading.value = false } }
function openEditor (item: Anniversary | null) { editing.value = item; Object.assign(form, { title: item?.title ?? '', description: item?.description ?? '', category: item?.category ?? '我们', eventDate: item?.eventDate.slice(0,10) ?? '', recurrence: item?.recurrence ?? 'yearly', reminderOffsets: item?.reminderOffsets.slice() ?? [30,7,1,0], reminderEnabled: item?.reminderEnabled ?? true }); editorError.value = ''; editorOpen.value = true }
function closeEditor () { editorOpen.value = false }
function changeDate (event: { detail: { value: string } }) { form.eventDate = event.detail.value }
function toggleOffset (offset: number) { form.reminderOffsets = form.reminderOffsets.includes(offset) ? form.reminderOffsets.filter(value => value !== offset) : [...form.reminderOffsets, offset].sort((a,b) => b-a) }
async function save () { if (!form.title.trim() || !form.category.trim() || !form.eventDate) { editorError.value = '请填写名称、分类和日期'; return } try { editing.value ? await updateAnniversary(await token(), editing.value, form) : await createAnniversary(await token(), form); editorOpen.value = false; await load() } catch (reason) { editorError.value = message(reason) } }
async function remove () { if (!editing.value) return; const { confirm } = await Taro.showModal({ title: '删除纪念日？', content: '删除后会停止未来提醒。' }); if (!confirm) return; await deleteAnniversary(await token(), editing.value); editorOpen.value = false; await load() }
function reminderLabel (values: number[]) { return values.map(value => value === 0 ? '当天' : `${value}天前`).join('、') }
function formatCompactDate (value: string) { return `${value.slice(0, 4)}.${value.slice(5, 7)}.${value.slice(8, 10)}` }
function countdownLabel (item: Anniversary) { if (item.daysUntil === 0) return '就是今天'; return item.recurrence === 'once' && item.daysUntil < 0 ? '已经过去' : '距离下次' }
function countdownRank (item: Anniversary) { return item.recurrence === 'once' && item.daysUntil < 0 ? 1_000_000 + Math.abs(item.daysUntil) : item.daysUntil }
function message (reason: unknown) { return reason instanceof Error ? reason.message : '操作失败，请重试' }
</script>

<style lang="scss">
.ann-page { min-height: 100%; padding: 24rpx 32rpx calc(42rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.ann-header-add { display: flex; width: 76rpx; height: 76rpx; flex-shrink: 0; align-items: center; justify-content: center; margin: 0 20rpx 0 12rpx; padding: 0; border: 0; border-radius: 50%; background: var(--primary-bg); color: var(--primary); line-height: 1; }
.ann-header-add::after, .ann-card::after { border: 0; }
.editor-eyebrow { display: block; color: var(--primary); font-size: 19rpx; font-weight: 700; }
.state { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 68rpx 24rpx 42rpx; color: var(--text-secondary); text-align: center; }
.state button { padding: 12rpx 30rpx; border: 0; background: var(--primary); color: #fff; }
.state-title { color: var(--text); font-size: 28rpx; font-weight: 700; }
.state-desc { font-size: 22rpx; }
.ann-list { display: flex; flex-direction: column; gap: 20rpx; }
.ann-card { position: relative; width: 100%; overflow: hidden; padding: 30rpx 28rpx 24rpx; color: var(--text); text-align: left; box-sizing: border-box; }
.ann-card__deco { position: absolute; right: 20rpx; top: 20rpx; opacity: .3; pointer-events: none; }
.ann-card__head { position: relative; z-index: 1; display: flex; align-items: center; gap: 12rpx; padding-right: 56rpx; }
.ann-card__title { min-width: 0; overflow: hidden; flex: 1; font-size: 30rpx; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.ann-card__badge { flex-shrink: 0; padding: 4rpx 13rpx; border-radius: 999rpx; background: var(--primary-bg); color: var(--primary); font-size: 18rpx; font-weight: 800; }
.ann-card__stats { position: relative; z-index: 1; display: flex; align-items: center; gap: 14rpx; margin-top: 14rpx; padding: 10rpx 0; }
.ann-card__stat { color: var(--text-secondary); font-size: 22rpx; font-weight: 600; }
.ann-card__number { color: var(--primary); font-size: 36rpx; font-weight: 900; }
.ann-card__divider { color: var(--border); font-size: 26rpx; font-weight: 300; }
.ann-card__info { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: var(--text-secondary); font-size: 19rpx; }
.ann-card__info text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ann-card__info text:last-child { flex-shrink: 0; }
.ann-card__desc { position: relative; z-index: 1; display: block; margin-top: 8rpx; overflow: hidden; color: var(--text-tertiary); font-size: 19rpx; text-overflow: ellipsis; white-space: nowrap; }
.overlay { position: fixed; z-index: 80; inset: 0; display: flex; align-items: flex-end; background: rgba(57,35,44,.28); }
.editor { width: 100%; max-height: 91vh; overflow-y: auto; box-sizing: border-box; }
.editor-paper { position: relative; width: 100%; padding: 42rpx 30rpx calc(30rpx + env(safe-area-inset-bottom)); overflow: hidden; border-radius: 22rpx 22rpx 0 0; background: var(--paper); box-shadow: 0 -10rpx 30rpx rgba(57,35,44,.12); box-sizing: border-box; }
.editor-deco { position: absolute; right: -18rpx; top: 10rpx; opacity: .22; pointer-events: none; }
.editor-head { position: relative; z-index: 1; display: flex; min-height: 76rpx; align-items: flex-start; justify-content: space-between; }
.editor-title { display: block; margin-top: 3rpx; color: var(--text); font-size: 32rpx; font-weight: 800; }
.editor-close { position: absolute; z-index: 3; right: -12rpx; top: -16rpx; display: flex; width: 82rpx; height: 82rpx; align-items: center; justify-content: center; padding: 0; border: 0; background: transparent; line-height: 1; }
.editor-divider { position: relative; display: flex; align-items: center; justify-content: center; margin: 6rpx 0 4rpx; }
.editor-divider::before, .editor-divider::after { content: ''; flex: 1; border-top: 2rpx dashed var(--border); }
.editor-divider image { margin: 0 10rpx; }
.field-label { display: block; margin: 18rpx 0 8rpx; color: var(--text-secondary); font-size: 22rpx; font-weight: 700; line-height: 1.4; }
.field-input, .field-textarea { width: 100%; border: 2rpx solid var(--border); border-radius: 10rpx 24rpx 18rpx 12rpx; background: var(--paper-warm); box-sizing: border-box; color: var(--text); font-size: 25rpx; }
.field-input { height: 82rpx; padding: 0 20rpx; line-height: 82rpx; }
input.field-input { line-height: normal; }
.field-input.placeholder { color: var(--text-tertiary); }
.field-textarea { height: 130rpx; min-height: 130rpx; padding: 18rpx 20rpx; line-height: 1.5; }
.field-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 14rpx; }
.segmented { display: grid; height: 82rpx; grid-template-columns: 1fr 1fr; overflow: hidden; border: 2rpx solid var(--border); border-radius: 10rpx 24rpx 18rpx 12rpx; box-sizing: border-box; }
.segmented > view, .offsets > view { display: flex; min-width: 0; align-items: center; justify-content: center; padding: 0 8rpx; background: var(--paper-warm); color: var(--text-secondary); font-size: 21rpx; line-height: 1; box-sizing: border-box; }
.segmented > view + view { border-left: 2rpx dashed var(--border); }
.segmented > view.active, .offsets > view.active { background: var(--primary-bg); color: var(--primary); font-weight: 700; }
.offsets { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 9rpx; }
.offsets > view { height: 68rpx; border: 2rpx dashed var(--border); border-radius: 12rpx 20rpx 16rpx 10rpx; }
.offsets > view.active { border-color: var(--primary); }
.editor-error { display: block; margin-top: 14rpx; color: #d94761; font-size: 22rpx; }
.editor-actions { display: flex; gap: 12rpx; margin-top: 24rpx; }
.editor-actions > view { display: flex; height: 78rpx; align-items: center; justify-content: center; border-radius: 10rpx 24rpx 18rpx 12rpx; font-size: 23rpx; line-height: 1; box-sizing: border-box; }
.editor-actions .delete { flex: 1; background: var(--gray-bg); color: #c1485d; }
.editor-actions .save { flex: 2; background: var(--primary); box-shadow: 3rpx 5rpx 0 var(--sakura-shadow); color: #fff; font-weight: 700; }
@media (max-width: 360px) { .ann-page { padding-right: 24rpx; padding-left: 24rpx; } .ann-card { padding-right: 22rpx; padding-left: 22rpx; } .ann-card__stats { gap: 9rpx; } .ann-card__stat { font-size: 20rpx; } .ann-card__number { font-size: 32rpx; } .editor-paper { padding-right: 24rpx; padding-left: 24rpx; } }
</style>
