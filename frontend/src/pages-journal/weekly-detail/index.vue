<template>
  <page-shell show-back :back-title="pageTitle" :back-fallback-url="WEEKLY_JOURNAL_ROUTE" @scrolltolower="loadMore">
    <view class="weekly-detail">
      <view v-if="loading" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="weekly-journal" size="72rpx" />
        <text>正在翻开这一周</text>
      </view>

      <view v-else-if="error || !detail" class="state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="state__title">这一周暂时打不开</text>
        <text class="state__desc">{{ error || '没有找到对应手帐' }}</text>
        <button class="state__action" @tap="reload">重新打开</button>
      </view>

      <template v-else>
        <view class="cover journal-card">
          <view class="washi-strip" />
          <view class="cover__head">
            <view>
              <text class="cover__eyebrow">{{ detail.status === 'current' ? '本周手帐' : '往期周报' }}</text>
              <text class="cover__title">{{ displayRange(detail.weekStart, detail.weekEnd) }}</text>
            </view>
            <text :class="['cover__badge', detail.status === 'current' ? 'cover__badge--live' : '']">
              {{ detail.status === 'current' ? '尚未装订' : '已装订' }}
            </text>
          </view>
          <view class="stats">
            <view><text class="stats__num">{{ detail.stats.orders }}</text><text class="stats__label">一起吃饭</text></view>
            <view><text class="stats__num">{{ detail.stats.reviews }}</text><text class="stats__label">菜品评价</text></view>
            <view><text class="stats__num">{{ detail.stats.photos }}</text><text class="stats__label">补充照片</text></view>
            <view><text class="stats__num">{{ detail.stats.wishes }}</text><text class="stats__label">完成愿望</text></view>
          </view>
          <text v-if="detail.status === 'current'" class="cover__note">这一页还会继续变化，下周一才会装订保存。</text>
        </view>

        <view class="section-head">
          <text>双方感想</text>
          <text v-if="detail.status === 'current'">装订后可写</text>
          <text v-else>只改自己的那一句</text>
        </view>

        <view class="reflections journal-card">
          <view class="washi-strip" />
          <view v-if="detail.status === 'frozen'" class="reflection-mine">
            <view class="moods">
              <button
                v-for="mood in moods"
                :key="mood.key"
                :class="{ active: draftMood === mood.key }"
                @tap="selectMood(mood.key)"
              >
                <line-icon :name="mood.icon" size="40rpx" />
                <text>{{ mood.label }}</text>
              </button>
            </view>
            <textarea
              v-model="draftNote"
              maxlength="120"
              placeholder="这一周最想记住的是..."
            />
            <text v-if="saveError" class="save-error">{{ saveError }}</text>
            <button class="save" :disabled="saving" @tap="saveReflection">
              {{ saving ? '保存中…' : '保存我的感想' }}
            </button>
          </view>
          <view v-else class="reflection-empty">
            <line-icon name="note" size="48rpx" />
            <text>本周还在进行中，装订后再写感想。</text>
          </view>

          <view v-if="otherReflections.length" class="reflection-others">
            <view v-for="item in otherReflections" :key="item.id" class="reflection-other">
              <text class="reflection-other__mood">{{ moodLabel(item.mood) }}</text>
              <text class="reflection-other__note">{{ item.note || 'TA 还没有补充文字' }}</text>
            </view>
          </view>
        </view>

        <view class="section-head">
          <text>这一周的痕迹</text>
          <text>{{ detail.stats.events }} 段</text>
        </view>

        <view v-if="!events.length" class="state journal-card">
          <view class="washi-strip" />
          <line-icon name="deco-petal" size="72rpx" />
          <text class="state__title">这一周还很安静</text>
          <text class="state__desc">一起点餐、写评价或完成愿望后，会慢慢出现在这里</text>
        </view>

        <view v-else class="day-list">
          <view v-for="section in daySections" :key="section.key" class="day-section">
            <view class="day-section__label">
              <line-icon name="deco-journal-tape" size="38rpx" />
              <text>{{ section.label }}</text>
            </view>

            <button
              v-for="card in section.cards"
              :key="card.id"
              :class="[
                'event-card',
                'journal-card',
                card.coverUrl ? 'event-card--polaroid' : 'event-card--note'
              ]"
              @tap="openEvent(card.id)"
            >
              <view class="washi-strip" />

              <view v-if="getCardImageSrc(card)" class="polaroid">
                <view class="polaroid__stage">
                  <image
                    class="polaroid__photo"
                    :src="getCardImageSrc(card)"
                    mode="aspectFill"
                    :lazy-load="true"
                    @error="markCardImageFailed(card)"
                  />
                  <text v-if="card.extraCount > 0" class="polaroid__badge">+{{ card.extraCount }}</text>
                </view>
                <view class="polaroid__body">
                  <view class="event-card__meta">
                    <view class="event-card__kind">
                      <line-icon :name="card.icon" size="32rpx" />
                      <text>{{ card.kindLabel }}</text>
                    </view>
                    <text class="event-card__time">{{ card.timeLabel }}</text>
                  </view>
                  <text class="event-card__title">{{ card.title }}</text>
                  <text v-if="card.summary" class="event-card__summary">{{ card.summary }}</text>
                </view>
              </view>

              <view v-else class="note-body">
                <view class="event-card__meta">
                  <view class="event-card__kind">
                    <line-icon :name="card.icon" size="32rpx" />
                    <text>{{ card.kindLabel }}</text>
                  </view>
                  <text class="event-card__time">{{ card.timeLabel }}</text>
                </view>
                <text class="event-card__title">{{ card.title }}</text>
                <text v-if="card.summary" class="event-card__summary">{{ card.summary }}</text>
              </view>
            </button>
          </view>

          <view class="footer-status">
            <button v-if="hasMore" class="load-more" :disabled="loadingMore" @tap="loadMore">
              {{ loadingMore ? '正在翻页...' : '继续翻下一页' }}
            </button>
            <text v-else-if="events.length">已经看到这周的最后一页</text>
          </view>
        </view>
      </template>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow, getCurrentInstance } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import type { IconName } from '../../constants/icons'
import {
  buildJournalTimelineDetailRoute,
  WEEKLY_JOURNAL_ROUTE
} from '../../constants/navigation'
import { queryKeys } from '../../constants/query-keys'
import { useVariantImage } from '../../hooks/use-variant-image'
import { triggerLightHaptic } from '../../utils/haptics'
import {
  getCurrentWeeklyEvents,
  getWeeklyJournalEvents,
  saveWeeklyReflection as saveReflectionApi
} from '../../services/weekly-journals'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import type { JournalEvent, JournalEventKind } from '../../types/journal-event'
import type { WeeklyJournalEventsResponse, WeeklyReflection } from '../../types/weekly-journal'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface EventCardView {
  id: string
  title: string
  summary: string | null
  kindLabel: string
  icon: IconName
  timeLabel: string
  coverUrl: string
  extraCount: number
  dayKey: string
  dayLabel: string
}

interface DaySectionView {
  key: string
  label: string
  cards: EventCardView[]
}

const moods: Array<{ key: string; label: string; icon: IconName }> = [
  { key: 'happy', label: '开心', icon: 'heart' },
  { key: 'warm', label: '温暖', icon: 'deco-cluster' },
  { key: 'calm', label: '平静', icon: 'coffee' },
  { key: 'tired', label: '有点累', icon: 'note' },
  { key: 'mixed', label: '五味杂陈', icon: 'star' }
]

const auth = useAuthStore()
const queryStore = useSessionQueryStore()
const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

const mode = ref<'current' | 'frozen'>('current')
const journalId = ref<string | null>(null)
const detail = ref<WeeklyJournalEventsResponse | null>(null)
const events = ref<JournalEvent[]>([])
const hasMore = ref(false)
const nextCursor = ref<string | null>(null)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref('')
const draftMood = ref<string | null>(null)
const draftNote = ref('')
const saveError = ref('')
const saving = ref(false)

const currentUserId = computed(() => auth.user?.id ?? '')
const pageTitle = computed(() => (mode.value === 'current' ? '本周手帐' : '周手帐'))
const otherReflections = computed(() => {
  if (!detail.value) return [] as WeeklyReflection[]
  return detail.value.reflections.filter(item => item.userId !== currentUserId.value)
})
const daySections = computed<DaySectionView[]>(() => {
  const sections: DaySectionView[] = []
  const indexByKey = new Map<string, number>()

  events.value.forEach(event => {
    const card = toCardView(event)
    const existing = indexByKey.get(card.dayKey)
    if (existing === undefined) {
      indexByKey.set(card.dayKey, sections.length)
      sections.push({
        key: card.dayKey,
        label: card.dayLabel,
        cards: [card]
      })
      return
    }
    sections[existing].cards.push(card)
  })

  return sections
})

useDidShow(() => {
  readRoute()
  void load()
})

function readRoute () {
  const params = getCurrentInstance()?.router?.params ?? {}
  const id = typeof params.id === 'string' ? decodeURIComponent(params.id) : ''
  const routeMode = typeof params.mode === 'string' ? params.mode : ''
  if (id) {
    mode.value = 'frozen'
    journalId.value = id
    return
  }
  mode.value = 'current'
  journalId.value = null
  if (routeMode && routeMode !== 'current') {
    error.value = '无效的手帐入口'
  }
}

function cacheKey () {
  return mode.value === 'current' ? 'current' : (journalId.value ?? 'unknown')
}

async function token () {
  if (!auth.accessToken) await auth.bootstrap()
  if (!auth.accessToken) throw new Error('请先登录')
  return auth.accessToken
}

async function load (force = false) {
  if (mode.value === 'frozen' && !journalId.value) {
    error.value = '缺少周手帐编号'
    detail.value = null
    events.value = []
    return
  }

  const key = queryKeys.weeklyDetail(cacheKey())
  const cached = queryStore.peek<WeeklyJournalEventsResponse>(key)
  if (cached && !force) {
    applyDetail(cached)
  }

  loading.value = !cached || force
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    const accessToken = await token()
    const response = await queryStore.ensure(
      key,
      CACHE_STALE_TIME.detail,
      async () => {
        if (mode.value === 'current') {
          return getCurrentWeeklyEvents(accessToken)
        }
        return getWeeklyJournalEvents(accessToken, journalId.value as string)
      },
      { force }
    )
    applyDetail(response)
    seedDraft(response.reflections)
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

async function loadMore () {
  if (!hasMore.value || loadingMore.value || !detail.value) return
  loadingMore.value = true
  try {
    const accessToken = await token()
    const page = mode.value === 'current'
      ? await getCurrentWeeklyEvents(accessToken, nextCursor.value)
      : await getWeeklyJournalEvents(accessToken, journalId.value as string, nextCursor.value)

    events.value = [...events.value, ...page.events]
    hasMore.value = page.hasMore
    nextCursor.value = page.nextCursor

    const merged: WeeklyJournalEventsResponse = {
      ...detail.value,
      events: events.value,
      hasMore: page.hasMore,
      nextCursor: page.nextCursor
    }
    detail.value = merged
    queryStore.set(queryKeys.weeklyDetail(cacheKey()), CACHE_STALE_TIME.detail, merged)
  } catch (reason) {
    Taro.showToast({ title: message(reason), icon: 'none' })
  } finally {
    loadingMore.value = false
  }
}

function applyDetail (response: WeeklyJournalEventsResponse) {
  detail.value = response
  events.value = response.events
  hasMore.value = response.hasMore
  nextCursor.value = response.nextCursor
  mode.value = response.status
  journalId.value = response.journalId
}

function seedDraft (reflections: WeeklyReflection[]) {
  const mine = reflections.find(item => item.userId === currentUserId.value)
  draftMood.value = mine?.mood ?? null
  draftNote.value = mine?.note ?? ''
  saveError.value = ''
}

async function saveReflection () {
  if (mode.value !== 'frozen' || !journalId.value || saving.value) return
  topUpSubscriptionsOnUserGesture()
  saving.value = true
  saveError.value = ''
  try {
    await saveReflectionApi(await token(), journalId.value, {
      mood: draftMood.value,
      note: draftNote.value.trim() || null
    })
    queryStore.invalidate(queryKeys.weekly())
    queryStore.invalidate(queryKeys.weeklyDetail(cacheKey()))
    await load(true)
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (reason) {
    saveError.value = message(reason)
  } finally {
    saving.value = false
  }
}

function reload () {
  void load(true)
}

function openEvent (eventId: string) {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildJournalTimelineDetailRoute(eventId) })
}

function getCardImageSrc (card: EventCardView) {
  return getVariantImageSrc(card.coverUrl, card.id)
}

function markCardImageFailed (card: EventCardView) {
  markImageFailed(card.coverUrl, card.id)
}

function toCardView (event: JournalEvent): EventCardView {
  const previewUrls = getPreviewImages(event)
  const day = getDayMeta(event.occurredAt, detail.value?.timezone)
  return {
    id: event.id,
    title: event.title,
    summary: event.summary,
    kindLabel: getKindLabel(event.kind),
    icon: getEventIcon(event.kind),
    timeLabel: formatTime(event.occurredAt),
    coverUrl: previewUrls[0] ?? '',
    extraCount: Math.max(0, previewUrls.length - 1),
    dayKey: day.key,
    dayLabel: day.label
  }
}

function getEventIcon (kind: JournalEventKind): IconName {
  if (kind === 'order_completed') return 'hot-dish'
  if (kind === 'review_saved') return 'deco-rating'
  if (kind === 'wish_completed') return 'wish-completed'
  return 'calendar-date'
}

function getKindLabel (kind: JournalEventKind) {
  if (kind === 'order_completed') return '共同点餐'
  if (kind === 'review_saved') return '菜品评价'
  if (kind === 'wish_completed') return '愿望完成'
  return '纪念日'
}

function pushUnique (urls: string[], seen: Set<string>, value: unknown) {
  if (typeof value !== 'string') return
  const url = value.trim()
  if (!url || seen.has(url)) return
  seen.add(url)
  urls.push(url)
}

function getPreviewImages (event: JournalEvent) {
  const urls: string[] = []
  const seen = new Set<string>()

  for (const supplement of event.supplements) {
    for (const image of supplement.images) {
      pushUnique(urls, seen, image.url)
    }
  }

  const payload = event.payload ?? {}
  pushUnique(urls, seen, payload.photoUrl)
  pushUnique(urls, seen, payload.dishImageUrl)

  if (Array.isArray(payload.items)) {
    for (const item of payload.items) {
      if (!item || typeof item !== 'object') continue
      pushUnique(urls, seen, (item as { imageUrl?: unknown }).imageUrl)
    }
  }

  return urls
}

function getDayMeta (value: string, timezone?: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return { key: 'unknown', label: '日期待定' }
  }

  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: timezone || undefined,
    month: 'numeric',
    day: 'numeric',
    weekday: 'short'
  }).formatToParts(date)

  const month = parts.find(part => part.type === 'month')?.value ?? String(date.getMonth() + 1)
  const day = parts.find(part => part.type === 'day')?.value ?? String(date.getDate())
  const weekday = parts.find(part => part.type === 'weekday')?.value ?? ''
  const keyParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || undefined,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)

  return {
    key: keyParts,
    label: `${month}月${day}日 ${weekday}`
  }
}

function formatTime (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function displayRange (start: string, end: string) {
  const exclusiveEnd = new Date(`${end}T00:00:00.000Z`)
  exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() - 1)
  const displayEnd = exclusiveEnd.toISOString().slice(0, 10)
  return `${start.slice(5).replace('-', '.')} - ${displayEnd.slice(5).replace('-', '.')}`
}

function selectMood (mood: string) {
  triggerLightHaptic()
  draftMood.value = mood
}

function moodLabel (mood: string | null) {
  return moods.find(item => item.key === mood)?.label ?? '未选择心情'
}

function message (reason: unknown) {
  return reason instanceof Error ? reason.message : '加载失败，请重试'
}
</script>

<style lang="scss">
.weekly-detail {
  min-height: 100%;
  padding: 12rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.state,
.cover,
.reflections,
.event-card {
  position: relative;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 68rpx 24rpx 42rpx;
  color: var(--text-secondary);
  text-align: center;
}

.state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.state__desc {
  font-size: 22rpx;
}

.state__action,
.save,
.load-more {
  border: 0;
}

.state__action::after,
.save::after,
.load-more::after,
.moods button::after,
.event-card::after {
  border: 0;
}

.state__action {
  margin-top: 8rpx;
  padding: 14rpx 36rpx;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.cover {
  padding: 28rpx 24rpx 24rpx;
  border-color: var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.cover__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.cover__eyebrow {
  display: block;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 600;
}

.cover__title {
  display: block;
  margin-top: 6rpx;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  font-family: var(--font-num);
}

.cover__badge {
  flex-shrink: 0;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 600;
}

.cover__badge--live {
  background: var(--danger-bg);
  color: var(--danger);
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
  font-size: 34rpx;
  font-weight: 700;
  font-family: var(--font-num);
}

.stats__label {
  color: var(--text-secondary);
  font-size: 19rpx;
  white-space: nowrap;
}

.cover__note {
  display: block;
  margin-top: 18rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.section-head {
  display: flex;
  justify-content: space-between;
  margin: 28rpx 6rpx 14rpx;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.section-head text:last-child {
  color: var(--text-tertiary);
  font-size: 21rpx;
  font-weight: 400;
  font-family: var(--font-num);
}

.reflections {
  padding: 26rpx 24rpx 24rpx;
}

.moods {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8rpx;
}

.moods button {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  margin: 0;
  padding: 12rpx 2rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 18rpx;
}

.moods button.active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.reflections textarea {
  width: 100%;
  min-height: 140rpx;
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  box-sizing: border-box;
  color: var(--text);
  font-size: 24rpx;
}

.save-error {
  display: block;
  margin-top: 10rpx;
  color: var(--danger);
  font-size: 21rpx;
}

.save {
  display: flex;
  width: 100%;
  height: 80rpx;
  align-items: center;
  justify-content: center;
  margin-top: 18rpx;
  border-radius: 999rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.reflection-empty {
  display: flex;
  align-items: center;
  gap: 12rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.reflection-others {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 20rpx;
}

.reflection-other {
  padding: 16rpx 18rpx;
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.reflection-other__mood {
  display: block;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
}

.reflection-other__note {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.day-list {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.day-section__label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin: 18rpx 4rpx 12rpx;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-num);
}

.event-card {
  width: 100%;
  margin-bottom: 16rpx;
  padding: 24rpx 22rpx 20rpx;
  color: var(--text);
  text-align: left;
}

.polaroid__stage {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 320rpx;
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.polaroid__photo {
  width: 100%;
  height: 100%;
}

.polaroid__badge {
  position: absolute;
  right: 12rpx;
  bottom: 12rpx;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  background: var(--overlay);
  color: #fff;
  font-size: 18rpx;
  font-family: var(--font-num);
}

.polaroid__body,
.note-body {
  margin-top: 14rpx;
}

.note-body {
  margin-top: 0;
}

.event-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.event-card__kind {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 600;
}

.event-card__time {
  color: var(--text-tertiary);
  font-size: 20rpx;
  font-family: var(--font-num);
}

.event-card__title {
  display: block;
  margin-top: 10rpx;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.event-card__summary {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.footer-status {
  display: flex;
  justify-content: center;
  padding: 12rpx 0 8rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.load-more {
  width: 100%;
  padding: 16rpx;
  border: 2rpx dashed var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}
</style>
