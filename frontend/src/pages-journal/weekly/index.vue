<template>
  <page-shell show-back back-title="本周手帐">
    <view class="weekly-page">
      <view class="weekly-heading journal-card">
        <view class="washi-strip" />
        <view class="weekly-heading__icon">
          <line-icon name="weekly-journal" size="64rpx" />
        </view>
        <view class="weekly-heading__copy">
          <text class="title">这一周，我们一起</text>
          <text class="desc">点开某一周，翻看装订好的共同生活</text>
        </view>
      </view>

      <view v-if="loading" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="weekly-journal" size="72rpx" />
        <text>正在整理本周</text>
      </view>

      <view v-else-if="error" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text>{{ error }}</text>
        <button @tap="refresh">重试</button>
      </view>

      <template v-else>
        <button v-if="preview" class="current-card journal-card" @tap="openCurrent">
          <view class="washi-strip" />
          <view class="week-label">
            <text>本周进行中</text>
            <text>{{ displayRange(preview.weekStart, preview.weekEnd) }}</text>
          </view>
          <view class="stats">
            <view><text class="stats__num">{{ preview.stats.orders }}</text><text class="stats__label">一起吃饭</text></view>
            <view><text class="stats__num">{{ preview.stats.reviews }}</text><text class="stats__label">菜品评价</text></view>
            <view><text class="stats__num">{{ preview.stats.photos }}</text><text class="stats__label">补充照片</text></view>
            <view><text class="stats__num">{{ preview.stats.wishes }}</text><text class="stats__label">完成愿望</text></view>
          </view>
          <view class="current-action">
            <text class="current-note">这一页还会继续变化，下周一才会装订保存。</text>
            <view class="open-chip">
              <text>打开本周</text>
              <line-icon name="arrow-right" size="28rpx" />
            </view>
          </view>
        </button>

        <view class="history-head">
          <text>以前的每一周</text>
          <text>{{ journals.length }} 页</text>
        </view>

        <view v-if="!journals.length" class="state journal-card">
          <view class="washi-strip" />
          <line-icon name="calendar-date" size="72rpx" />
          <text>还没有装订好的周报</text>
        </view>

        <view v-else class="journal-list">
          <button
            v-for="journal in journals"
            :key="journal.id"
            class="history-card journal-card"
            @tap="openJournal(journal.id)"
          >
            <view class="washi-strip" />
            <view class="week-label">
              <text>{{ displayRange(journal.snapshot.weekStart, journal.snapshot.weekEnd) }}</text>
              <text>已装订</text>
            </view>
            <view class="history-stats">
              <text>{{ journal.orderCount }} 餐</text>
              <text>{{ journal.reviewCount }} 评</text>
              <text>{{ journal.photoCount }} 图</text>
              <text>{{ journal.wishCount }} 个愿望</text>
            </view>
            <view class="reflection-preview">
              <text v-for="reflection in journal.reflections" :key="reflection.id">
                {{ moodLabel(reflection.mood) }} {{ reflection.note || '这一周没有补充文字' }}
              </text>
              <text v-if="!journal.reflections.length" class="reflection-empty">点开后可以写下这一周的感想</text>
            </view>
            <view class="open-row">
              <text>打开这一周</text>
              <line-icon name="arrow-right" size="34rpx" />
            </view>
          </button>

          <button v-if="nextCursor" class="load-more" :disabled="loadingMore" @tap="loadMore">
            {{ loadingMore ? '正在翻页...' : '继续翻下一页' }}
          </button>
        </view>
      </template>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import {
  buildCurrentWeeklyJournalRoute,
  buildWeeklyJournalDetailRoute
} from '../../constants/navigation'
import { queryKeys } from '../../constants/query-keys'
import { getCurrentWeeklyPreview, listWeeklyJournals } from '../../services/weekly-journals'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import type { WeeklyJournal, WeeklySnapshot } from '../../types/weekly-journal'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface WeeklyOverview {
  preview: WeeklySnapshot
  journals: WeeklyJournal[]
  nextCursor: string | null
}

const moods = [
  { key: 'happy', label: '开心' },
  { key: 'warm', label: '温暖' },
  { key: 'calm', label: '平静' },
  { key: 'tired', label: '有点累' },
  { key: 'mixed', label: '五味杂陈' }
]

const queryStore = useSessionQueryStore()
const cachedOverview = queryStore.peek<WeeklyOverview>(queryKeys.weekly())
const preview = ref<WeeklySnapshot | null>(cachedOverview?.preview ?? null)
const journals = ref<WeeklyJournal[]>(cachedOverview?.journals ?? [])
const nextCursor = ref<string | null>(cachedOverview?.nextCursor ?? null)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref('')
const auth = useAuthStore()

useDidShow(() => {
  void load()
})

async function token () {
  if (!auth.accessToken) await auth.bootstrap()
  if (!auth.accessToken) throw new Error('请先登录')
  return auth.accessToken
}

async function load (force = false) {
  const key = queryKeys.weekly()
  const cached = queryStore.peek<WeeklyOverview>(key)
  if (cached) applyOverview(cached)
  loading.value = !cached
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    const overview = await queryStore.ensure<WeeklyOverview>(
      key,
      CACHE_STALE_TIME.journal,
      async () => {
        const accessToken = await token()
        const [current, page] = await Promise.all([
          getCurrentWeeklyPreview(accessToken),
          listWeeklyJournals(accessToken)
        ])
        return {
          preview: current,
          journals: page.items,
          nextCursor: page.nextCursor
        }
      },
      { force }
    )
    applyOverview(overview)
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

async function loadMore () {
  if (!nextCursor.value || loadingMore.value) return
  loadingMore.value = true
  try {
    const page = await listWeeklyJournals(await token(), nextCursor.value)
    const overview = {
      preview: preview.value as WeeklySnapshot,
      journals: [...journals.value, ...page.items],
      nextCursor: page.nextCursor
    }
    queryStore.set(queryKeys.weekly(), CACHE_STALE_TIME.journal, overview)
    applyOverview(overview)
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loadingMore.value = false
  }
}

function openCurrent () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildCurrentWeeklyJournalRoute() })
}

function openJournal (id: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildWeeklyJournalDetailRoute(id) })
}

function applyOverview (overview: WeeklyOverview) {
  preview.value = overview.preview
  journals.value = overview.journals
  nextCursor.value = overview.nextCursor
}

function refresh () {
  void load(true)
}

function displayRange (start: string, end: string) {
  const exclusiveEnd = new Date(`${end}T00:00:00.000Z`)
  exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() - 1)
  const displayEnd = exclusiveEnd.toISOString().slice(0, 10)
  return `${start.slice(5).replace('-', '.')} - ${displayEnd.slice(5).replace('-', '.')}`
}

function moodLabel (mood: string | null) {
  return moods.find(item => item.key === mood)?.label ?? '未选择心情'
}

function message (reason: unknown) {
  return reason instanceof Error ? reason.message : '加载失败，请重试'
}
</script>

<style lang="scss">
.weekly-page {
  min-height: 100%;
  padding: 12rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.weekly-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 20rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.weekly-heading__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
}

.weekly-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.title {
  display: block;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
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
  padding: 14rpx 36rpx;
  border: 0;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.state button::after,
.current-card::after,
.history-card::after,
.load-more::after {
  border: 0;
}

.current-card,
.history-card {
  position: relative;
  width: 100%;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  color: var(--text);
  text-align: left;
  box-shadow: var(--card-shadow-sm);
}

.current-card {
  padding: 26rpx 24rpx 22rpx;
  border-color: var(--border);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
}

.week-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
  font-family: var(--font-num);
}

.stats {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10rpx;
  margin-top: 20rpx;
}

.stats view {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  padding: 18rpx 4rpx;
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.stats__num {
  color: var(--primary);
  font-size: 36rpx;
  font-weight: 700;
  font-family: var(--font-num);
}

.stats__label {
  color: var(--text-secondary);
  font-size: 19rpx;
  white-space: nowrap;
}

.current-action {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 18rpx;
}

.current-note {
  min-width: 0;
  flex: 1;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.open-chip,
.open-row {
  display: flex;
  align-items: center;
  gap: 4rpx;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.open-chip {
  flex-shrink: 0;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
}

.history-head {
  display: flex;
  justify-content: space-between;
  margin: 28rpx 6rpx 14rpx;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.history-head text:last-child {
  color: var(--text-tertiary);
  font-size: 21rpx;
  font-weight: 400;
  font-family: var(--font-num);
}

.journal-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.history-card {
  padding: 26rpx 24rpx 22rpx;
}

.history-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.history-stats text {
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-family: var(--font-num);
}

.reflection-preview {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  margin-top: 12rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.reflection-empty {
  color: var(--text-tertiary);
}

.open-row {
  justify-content: flex-end;
  margin-top: 16rpx;
}

.load-more {
  width: 100%;
  padding: 16rpx;
  border: 1rpx dashed var(--border);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
}
</style>
