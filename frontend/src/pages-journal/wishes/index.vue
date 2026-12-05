<template>
  <page-shell show-back back-title="约会愿望">
    <view class="wishes-page">
      <view class="wishes-heading">
        <line-icon name="date-wish-list" size="92rpx" />
        <view class="wishes-heading__copy">
          <text class="wishes-heading__title">下一次，一起去</text>
          <text class="wishes-heading__desc">先把想做的小事写下来，再一起完成</text>
        </view>
      </view>

      <view class="wish-toolbar journal-card">
        <view class="washi-strip" />
        <view class="wish-search">
          <line-icon name="search" size="36rpx" />
          <input v-model="search" placeholder="找一个愿望" confirm-type="search" @confirm="refresh" />
        </view>
        <scroll-view :scroll-x="true" class="wish-filters">
          <view class="wish-filters__row">
            <button v-for="item in filters" :key="item.key || 'all'" :class="['wish-filter', { 'wish-filter--active': activeStatus === item.key }]" @tap="selectStatus(item.key)">{{ item.label }}</button>
          </view>
        </scroll-view>
      </view>

      <view v-if="isLoading" class="wish-state journal-card"><view class="washi-strip" /><line-icon name="date-wish-list" size="76rpx" /><text>正在翻愿望清单</text></view>
      <view v-else-if="error" class="wish-state journal-card"><view class="washi-strip" /><line-icon name="info" size="72rpx" /><text>{{ error }}</text><button @tap="refresh">重试</button></view>
      <view v-else-if="!wishes.length" class="wish-state journal-card"><view class="washi-strip" /><line-icon name="note" size="76rpx" /><text>这里还没有愿望</text><text class="wish-state__desc">从一顿想吃的饭、一个想去的地方开始</text></view>

      <view v-else class="wish-list">
        <view v-for="(wish, index) in wishes" :key="wish.id" class="wish-card journal-card">
          <view class="washi-strip" />
          <line-icon v-if="wish.status === 'completed'" class="wish-card__deco" name="wish-completed" size="54rpx" />
          <view class="wish-card__meta"><text>{{ wish.category }}</text><text>{{ statusLabel(wish.status) }}</text></view>
          <text class="wish-card__title">{{ wish.title }}</text>
          <text v-if="wish.description" class="wish-card__desc">{{ wish.description }}</text>
          <view class="wish-card__tags">
            <text v-if="wish.budgetLevel">{{ wish.budgetLevel }}</text>
            <text v-if="wish.timeFrame">{{ wish.timeFrame }}</text>
          </view>
          <view class="wish-card__actions">
            <button :disabled="index === 0" aria-label="上移" @tap="move(index, -1)"><line-icon name="arrow-left" size="34rpx" /></button>
            <button :disabled="index === wishes.length - 1" aria-label="下移" @tap="move(index, 1)"><line-icon name="arrow-right" size="34rpx" /></button>
            <button aria-label="编辑" @tap="openEditor(wish)"><line-icon name="edit" size="34rpx" /></button>
            <button v-if="wish.status !== 'completed'" class="wish-card__primary" @tap="complete(wish)">完成愿望</button>
            <button v-else class="wish-card__primary" @tap="reopen(wish)">重新计划</button>
          </view>
        </view>
      </view>
      <button class="wish-add" @tap="openEditor(null)"><line-icon name="plus" size="38rpx" /><text>写下新愿望</text></button>
    </view>

    <template #floating>
      <app-bottom-sheet
        :open="editorOpen"
        :title="editing ? '编辑愿望' : '写下新愿望'"
        :description="editing ? '随时补充预算、时间或心愿细节' : '先把想做的小事记下来，再一起慢慢实现'"
        icon="date-wish-list"
        variant="sheet"
        :content-key="editing?.id ?? 'new'"
        :busy="isSaving"
        @close="requestCloseEditor"
      >
        <view class="wish-editor-form">
          <view class="wish-editor-group">
            <text class="field-label">想一起做什么</text>
            <input v-model="form.title" class="field-input" maxlength="80" placeholder="例如：去海边看一次日出" />
            <text class="field-label">补充说明</text>
            <textarea v-model="form.description" class="field-textarea" maxlength="500" placeholder="时间、地点或为什么想去" />
          </view>

          <view class="wish-editor-group">
            <view class="field-grid">
              <view>
                <text class="field-label field-label--first">分类</text>
                <input v-model="form.category" class="field-input" maxlength="32" />
              </view>
              <view>
                <text class="field-label field-label--first">预算</text>
                <input v-model="form.budgetLevel" class="field-input" maxlength="32" placeholder="随意" />
              </view>
            </view>
            <text class="field-label">时间想法</text>
            <input v-model="form.timeFrame" class="field-input" maxlength="32" placeholder="这个月 / 周末 / 有空时" />
          </view>

          <text v-if="editorError" class="editor-error">{{ editorError }}</text>
        </view>

        <template #footer>
          <view class="wish-editor__actions">
            <button v-if="editing" class="delete" :disabled="isSaving" @tap="removeEditing">删除</button>
            <button class="save" :disabled="isSaving" @tap="save">{{ isSaving ? '保存中…' : '保存愿望' }}</button>
          </view>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { QUERY_PREFIX, queryKeys } from '../../constants/query-keys'
import { completeDateWish, createDateWish, deleteDateWish, listDateWishes, reorderDateWishes, reopenDateWish, updateDateWish } from '../../services/date-wishes'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import type { DateWish, DateWishInput, DateWishStatus } from '../../types/date-wish'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const filters: Array<{ key: DateWishStatus | null; label: string }> = [{ key: null, label: '全部' }, { key: 'idea', label: '想去' }, { key: 'planned', label: '计划中' }, { key: 'completed', label: '已完成' }]
const activeStatus = ref<DateWishStatus | null>(null)
const search = ref('')
const queryStore = useSessionQueryStore()
const wishes = ref<DateWish[]>(queryStore.peek<DateWish[]>(queryKeys.wishes(activeStatus.value, search.value)) ?? [])
const isLoading = ref(false)
const error = ref('')
const editorOpen = ref(false)
const editing = ref<DateWish | null>(null)
const isSaving = ref(false)
const editorError = ref('')
const initialSnapshot = ref('')
const form = reactive<DateWishInput>({ title: '', description: '', category: '约会', budgetLevel: '', timeFrame: '' })

useDidShow(() => { void load() })
async function token () { const auth = useAuthStore(); if (!auth.accessToken) await auth.bootstrap(); if (!auth.accessToken) throw new Error('请先登录'); return auth.accessToken }
async function load (force = false) { const key = queryKeys.wishes(activeStatus.value, search.value); const cached = queryStore.peek<DateWish[]>(key); if (cached) wishes.value = cached; isLoading.value = !cached; error.value = ''; try { if (!await ensureMainPageAccess()) return; wishes.value = await queryStore.ensure(key, CACHE_STALE_TIME.journal, async () => listDateWishes(await token(), { status: activeStatus.value, search: search.value }), { force }) } catch (reason) { error.value = message(reason) } finally { isLoading.value = false } }
function refresh () { void load(true) }
function selectStatus (value: DateWishStatus | null) { activeStatus.value = value; void load() }
function snapshotForm () {
  return JSON.stringify({
    title: form.title.trim(),
    description: (form.description ?? '').trim(),
    category: form.category.trim(),
    budgetLevel: (form.budgetLevel ?? '').trim(),
    timeFrame: (form.timeFrame ?? '').trim()
  })
}
function openEditor (wish: DateWish | null) { topUpSubscriptionsOnUserGesture(); editing.value = wish; Object.assign(form, { title: wish?.title ?? '', description: wish?.description ?? '', category: wish?.category ?? '约会', budgetLevel: wish?.budgetLevel ?? '', timeFrame: wish?.timeFrame ?? '' }); editorError.value = ''; initialSnapshot.value = snapshotForm(); editorOpen.value = true }
async function requestCloseEditor () {
  if (isSaving.value) return
  if (snapshotForm() !== initialSnapshot.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存的改动？',
      content: '当前编辑的愿望内容尚未保存。'
    })
    if (!confirm) return
  }
  editorOpen.value = false
}
async function save () { if (isSaving.value) return; if (!form.title.trim() || !form.category.trim()) { editorError.value = '请填写愿望和分类'; return } topUpSubscriptionsOnUserGesture(); isSaving.value = true; editorError.value = ''; try { editing.value ? await updateDateWish(await token(), editing.value, form) : await createDateWish(await token(), form); queryStore.invalidatePrefix(QUERY_PREFIX.wishes); editorOpen.value = false; await load(true) } catch (reason) { editorError.value = message(reason) } finally { isSaving.value = false } }
async function complete (wish: DateWish) { topUpSubscriptionsOnUserGesture(); try { await completeDateWish(await token(), wish); queryStore.invalidatePrefix(QUERY_PREFIX.wishes); await load(true); Taro.showToast({ title: '愿望完成啦', icon: 'success' }) } catch (reason) { Taro.showToast({ title: message(reason), icon: 'none' }) } }
async function reopen (wish: DateWish) { try { await reopenDateWish(await token(), wish); queryStore.invalidatePrefix(QUERY_PREFIX.wishes); await load(true) } catch (reason) { Taro.showToast({ title: message(reason), icon: 'none' }) } }
async function removeEditing () { if (!editing.value || isSaving.value) return; const { confirm } = await Taro.showModal({ title: '删除这个愿望？', content: '删除后不会再出现在共同清单中。' }); if (!confirm) return; isSaving.value = true; try { await deleteDateWish(await token(), editing.value); queryStore.invalidatePrefix(QUERY_PREFIX.wishes); editorOpen.value = false; await load(true) } catch (reason) { editorError.value = message(reason) } finally { isSaving.value = false } }
async function move (index: number, delta: number) { const target = index + delta; if (target < 0 || target >= wishes.value.length) return; const next = wishes.value.slice(); [next[index], next[target]] = [next[target], next[index]]; try { wishes.value = await reorderDateWishes(await token(), next); queryStore.invalidatePrefix(QUERY_PREFIX.wishes); queryStore.set(queryKeys.wishes(activeStatus.value, search.value), CACHE_STALE_TIME.journal, wishes.value) } catch (reason) { Taro.showToast({ title: message(reason), icon: 'none' }); await load(true) } }
function statusLabel (status: DateWishStatus) { return status === 'idea' ? '想去' : status === 'planned' ? '计划中' : status === 'completed' ? '已完成' : '已归档' }
function message (reason: unknown) { return reason instanceof Error ? reason.message : '操作失败，请重试' }
</script>

<style lang="scss">
.wishes-page { min-height: 100%; padding: 12rpx 28rpx calc(132rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.wishes-heading { position: relative; display: flex; align-items: center; gap: 18rpx; padding: 4rpx 8rpx 20rpx; }.wishes-heading__copy { min-width: 0; flex: 1; }.wishes-heading__title { display: block; color: var(--text); font-size: 36rpx; font-weight: 700; }.wishes-heading__desc { display: block; margin-top: 6rpx; color: var(--text-secondary); font-size: 23rpx; }
.wish-toolbar { position: relative; padding: 20rpx 20rpx 14rpx; margin-bottom: 22rpx; overflow: hidden; }.wish-search { display: flex; align-items: center; gap: 12rpx; padding: 14rpx 22rpx; border: 2rpx solid var(--border-soft); border-radius: 999rpx; background: var(--paper-warm); }.wish-search input { min-width: 0; flex: 1; font-size: 24rpx; }.wish-filters { margin-top: 10rpx; white-space: nowrap; }.wish-filters__row { display: inline-flex; gap: 8rpx; }.wish-filter { padding: 12rpx 20rpx; border: 0; border-bottom: 4rpx solid transparent; background: transparent; color: var(--text-secondary); font-size: 23rpx; }.wish-filter::after, .wish-state button::after, .wish-card__actions button::after, .wish-add::after, .wish-editor__head button::after, .wish-editor__actions button::after { border: 0; }.wish-filter--active { border-bottom-color: var(--primary); color: var(--primary); font-weight: 700; }
.wish-state { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 60rpx 26rpx 42rpx; color: var(--text-secondary); text-align: center; }.wish-state button { padding: 14rpx 36rpx; border: 0; border-radius: 999rpx; background: var(--primary); color: #fff; font-weight: 600; box-shadow: var(--cta-shadow); }.wish-state__desc { font-size: 22rpx; }
.wish-list { display: flex; flex-direction: column; gap: 18rpx; }.wish-card { position: relative; padding: 26rpx 24rpx 22rpx; overflow: hidden; }.wish-card__deco { position: absolute; right: 18rpx; top: 18rpx; opacity: .72; pointer-events: none; }.wish-card__meta { display: flex; gap: 12rpx; color: var(--primary); font-size: 20rpx; font-weight: 600; }.wish-card__title { display: block; margin-top: 10rpx; padding-right: 54rpx; color: var(--text); font-size: 29rpx; font-weight: 700; }.wish-card__desc { display: block; margin-top: 6rpx; color: var(--text-secondary); font-size: 23rpx; line-height: 1.5; }.wish-card__tags { display: flex; gap: 10rpx; margin-top: 12rpx; }.wish-card__tags text { padding: 6rpx 14rpx; border-radius: 999rpx; background: var(--primary-bg); color: var(--text-secondary); font-size: 20rpx; }.wish-card__actions { display: flex; align-items: center; gap: 10rpx; margin-top: 18rpx; }.wish-card__actions button { display: flex; width: 60rpx; height: 60rpx; align-items: center; justify-content: center; border: 0; border-radius: 50%; background: var(--gray-bg); }.wish-card__actions .wish-card__primary { width: auto; flex: 1; padding: 0 20rpx; border-radius: 999rpx; background: var(--primary); color: #fff; font-size: 23rpx; font-weight: 600; box-shadow: var(--cta-shadow); }
.wish-add { position: fixed; z-index: 30; left: 50%; bottom: calc(24rpx + env(safe-area-inset-bottom)); display: flex; width: 340rpx; height: 84rpx; align-items: center; justify-content: center; gap: 10rpx; transform: translateX(-50%); border: 0; border-radius: 999rpx; background: var(--primary); box-shadow: var(--cta-shadow); color: #fff; font-size: 26rpx; font-weight: 600; }
.wish-editor-form { display: flex; flex-direction: column; gap: 18rpx; }.wish-editor-group { padding: 20rpx; border: 1rpx solid var(--border-soft); border-radius: 22rpx; background: var(--paper); }.field-label { display: block; margin: 16rpx 0 8rpx; color: var(--text-secondary); font-size: 22rpx; font-weight: 600; }.wish-editor-group > .field-label:first-child, .field-label--first { margin-top: 0; }.field-input, .field-textarea { width: 100%; padding: 16rpx 18rpx; border: 2rpx solid var(--border-soft); border-radius: 16rpx; background: var(--card); box-sizing: border-box; color: var(--text); font-size: 24rpx; }.field-textarea { min-height: 120rpx; }.field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14rpx; }.editor-error { display: block; color: var(--danger); font-size: 22rpx; }.wish-editor__actions { display: flex; gap: 14rpx; }.wish-editor__actions button { display: flex; height: 82rpx; align-items: center; justify-content: center; margin: 0; border: 0; border-radius: 999rpx; font-size: 26rpx; font-weight: 700; line-height: 1; }.wish-editor__actions .delete { flex: 1; background: var(--gray-bg); color: var(--danger); }.wish-editor__actions .save { flex: 2; background: linear-gradient(135deg, var(--cta-from), var(--cta-to)); color: #fff; box-shadow: var(--cta-shadow); }.wish-editor__actions button[disabled] { opacity: 0.54; box-shadow: none; }
</style>
