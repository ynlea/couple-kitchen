<template>
  <page-shell show-back back-title="我们的时光线" @scrolltolower="journalStore.loadMore">
    <view class="timeline-page">
      <view class="timeline-heading">
        <line-icon name="journal-timeline" size="96rpx" />
        <view class="timeline-heading__copy">
          <text class="timeline-heading__eyebrow">OUR DAYS</text>
          <text class="timeline-heading__title">一起生活的痕迹</text>
          <text class="timeline-heading__desc">真实发生的小事，会慢慢长成回忆</text>
        </view>
        <line-icon class="timeline-heading__flower" name="sakura-cluster" size="54rpx" />
      </view>

      <view v-if="onThisDayCards.length" class="memory-strip journal-card">
        <view class="washi-strip" />
        <view class="memory-strip__head">
          <line-icon name="calendar-date" size="42rpx" />
          <text>历史上的今天</text>
        </view>
        <scroll-view class="memory-strip__scroll" :scroll-x="true">
          <view class="memory-strip__row">
            <button
              v-for="card in onThisDayCards"
              :key="card.id"
              :class="['memory-chip', card.coverUrl ? 'memory-chip--polaroid' : 'memory-chip--note']"
              @tap="openEvent(card.id)"
            >
              <view v-if="getCardImageSrc(card)" class="memory-chip__stage">
                <image
                  class="memory-chip__photo"
                  :src="getCardImageSrc(card)"
                  mode="aspectFill"
                  :lazy-load="true"
                  @error="markCardImageFailed(card)"
                />
              </view>
              <view v-else class="memory-chip__icon">
                <line-icon :name="card.icon" size="36rpx" />
              </view>
              <text class="memory-chip__year">{{ card.yearLabel }}</text>
              <text class="memory-chip__title">{{ card.title }}</text>
            </button>
          </view>
        </scroll-view>
      </view>

      <scroll-view class="timeline-filters" :scroll-x="true">
        <view class="timeline-filters__row">
          <button
            v-for="filter in JOURNAL_EVENT_FILTERS"
            :key="filter.key || 'all'"
            :class="['timeline-filter', { 'timeline-filter--active': journalStore.activeFilter === filter.key }]"
            @tap="selectFilter(filter.key)"
          >
            {{ filter.label }}
          </button>
        </view>
      </scroll-view>

      <view v-if="journalStore.isLoading" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="journal-timeline" size="80rpx" />
        <text>正在整理时光线</text>
      </view>

      <view v-else-if="journalStore.error && !journalStore.items.length" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="76rpx" />
        <text>{{ journalStore.error }}</text>
        <button class="timeline-state__action" @tap="retryPage">重新加载</button>
      </view>

      <view v-else-if="!journalStore.items.length" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="photo-frame" size="86rpx" />
        <text class="timeline-state__title">第一页还留着空白</text>
        <text class="timeline-state__desc">完成一次点餐或写下菜品评价后，回忆会自动来到这里</text>
      </view>

      <view v-else class="timeline-list">
        <view v-for="section in monthSections" :key="section.key" class="timeline-month">
          <view class="timeline-month__label">
            <line-icon name="journal-tape" size="42rpx" />
            <text>{{ section.label }}</text>
          </view>

          <button
            v-for="card in section.cards"
            :key="card.id"
            :class="[
              'timeline-card',
              'journal-card',
              card.coverUrl ? 'timeline-card--polaroid' : 'timeline-card--note',
              card.tilt ? 'timeline-card--tilt' : ''
            ]"
            @tap="openEvent(card.id)"
          >
            <view class="washi-strip" />
            <line-icon
              class="timeline-card__deco"
              :name="card.decoIcon"
              size="34rpx"
            />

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
                <view class="timeline-card__meta">
                  <view class="timeline-card__kind">
                    <line-icon :name="card.icon" size="34rpx" />
                    <text>{{ card.kindLabel }}</text>
                  </view>
                  <text>{{ card.dateLabel }}</text>
                </view>
                <text class="timeline-card__title">{{ card.title }}</text>
                <text v-if="card.summary" class="timeline-card__summary timeline-card__summary--one">{{ card.summary }}</text>
                <view class="timeline-card__foot">
                  <text v-if="card.supplementCount">{{ card.supplementCount }} 份补充</text>
                  <text v-if="card.reactionCount">{{ card.reactionCount }} 个回应</text>
                  <line-icon name="arrow-right" size="32rpx" />
                </view>
              </view>
            </view>

            <view v-else class="note-card">
              <view class="note-card__icon">
                <line-icon :name="card.icon" size="44rpx" />
              </view>
              <view class="note-card__body">
                <view class="timeline-card__meta">
                  <view class="timeline-card__kind">
                    <text>{{ card.kindLabel }}</text>
                  </view>
                  <text>{{ card.dateLabel }}</text>
                </view>
                <text class="timeline-card__title">{{ card.title }}</text>
                <text v-if="card.summary" class="timeline-card__summary">{{ card.summary }}</text>
                <view class="timeline-card__foot">
                  <text v-if="card.supplementCount">{{ card.supplementCount }} 份补充</text>
                  <text v-if="card.reactionCount">{{ card.reactionCount }} 个回应</text>
                  <line-icon name="arrow-right" size="32rpx" />
                </view>
              </view>
            </view>
          </button>
        </view>

        <view class="timeline-more">
          <text v-if="journalStore.isLoadingMore">正在翻下一页...</text>
          <button v-else-if="journalStore.error" @tap="journalStore.loadMore">加载失败，点此重试</button>
          <text v-else-if="!journalStore.hasMore">已经看到这里啦</text>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { buildJournalTimelineDetailRoute } from '../../constants/navigation'
import { useJournalEventsStore } from '../../stores/journal-events'
import type { IconName } from '../../constants/icons'
import type { JournalEvent, JournalEventFilter, JournalEventKind } from '../../types/journal-event'
import { JOURNAL_EVENT_FILTERS } from '../../types/journal-event'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { useVariantImage } from '../../hooks/use-variant-image'

interface TimelineCardView {
  id: string
  title: string
  summary: string | null
  kindLabel: string
  icon: IconName
  decoIcon: IconName
  dateLabel: string
  yearLabel: string
  coverUrl: string
  extraCount: number
  supplementCount: number
  reactionCount: number
  tilt: boolean
}

interface MonthSectionView {
  key: string
  label: string
  cards: TimelineCardView[]
}

const journalStore = useJournalEventsStore()
const onThisDay = ref<JournalEvent[]>([])
const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

const monthSections = computed<MonthSectionView[]>(() => {
  const sections: MonthSectionView[] = []
  const indexByKey = new Map<string, number>()

  for (const item of journalStore.items) {
    const month = getMonthMeta(item.occurredAt)
    const existing = indexByKey.get(month.key)
    const card = toCardView(item, existing === undefined ? 0 : sections[existing].cards.length)

    if (existing === undefined) {
      indexByKey.set(month.key, sections.length)
      sections.push({
        key: month.key,
        label: month.label,
        cards: [card]
      })
      continue
    }

    sections[existing].cards.push(card)
  }

  return sections
})

const onThisDayCards = computed(() => onThisDay.value.map((item, index) => toCardView(item, index)))

useDidShow(() => {
  void loadPage()
})

async function loadPage () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  await journalStore.reload(journalStore.activeFilter)
  try {
    onThisDay.value = await journalStore.loadOnThisDay()
  } catch {
    onThisDay.value = []
  }
}

function retryPage () {
  void journalStore.reload(journalStore.activeFilter, { force: true })
  void journalStore.loadOnThisDay({ force: true }).then(result => {
    onThisDay.value = result
  }).catch(() => undefined)
}

function selectFilter (filter: JournalEventFilter) {
  if (journalStore.activeFilter === filter) return
  void journalStore.reload(filter)
}

function openEvent (eventId: string) {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildJournalTimelineDetailRoute(eventId) })
}

function getCardImageSrc (card: TimelineCardView) {
  return getVariantImageSrc(card.coverUrl, card.id)
}

function markCardImageFailed (card: TimelineCardView) {
  markImageFailed(card.coverUrl, card.id)
}

function toCardView (event: JournalEvent, index: number): TimelineCardView {
  const previewUrls = getPreviewImages(event)
  return {
    id: event.id,
    title: event.title,
    summary: event.summary,
    kindLabel: getKindLabel(event.kind),
    icon: getEventIcon(event.kind),
    decoIcon: index % 2 === 0 ? 'sakura-petal' : 'heart',
    dateLabel: formatDate(event.occurredAt),
    yearLabel: getYear(event.occurredAt),
    coverUrl: previewUrls[0] ?? '',
    extraCount: Math.max(0, previewUrls.length - 1),
    supplementCount: event.supplements.length,
    reactionCount: getReactionCount(event),
    tilt: index % 2 === 1
  }
}

function getEventIcon (kind: JournalEventKind): IconName {
  if (kind === 'order_completed') return 'hot-dish'
  if (kind === 'review_saved') return 'rating-flower'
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

function getReactionCount (event: JournalEvent) {
  return event.reactions.reduce((total, item) => total + item.count, 0)
}

function getMonthMeta (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return {
      key: 'unknown',
      label: '日期待定'
    }
  }

  const year = date.getFullYear()
  const month = date.getMonth() + 1
  return {
    key: `${year}-${String(month).padStart(2, '0')}`,
    label: `${year}年${month}月`
  }
}

function formatDate (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '日期待定'
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
}

function getYear (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return String(date.getFullYear())
}
</script>

<style lang="scss">
.timeline-page {
  min-height: 100%;
  padding: 12rpx 28rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.timeline-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 4rpx 8rpx 20rpx;
}

.timeline-heading__copy {
  min-width: 0;
  flex: 1;
}

.timeline-heading__eyebrow {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.timeline-heading__title {
  display: block;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.timeline-heading__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.timeline-heading__flower {
  position: absolute;
  right: 0;
  top: -8rpx;
  pointer-events: none;
}

.memory-strip {
  position: relative;
  margin-bottom: 22rpx;
  padding: 30rpx 0 18rpx;
  overflow: hidden;
}

.memory-strip__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 0 24rpx 12rpx;
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.memory-strip__scroll {
  width: 100%;
  white-space: nowrap;
}

.memory-strip__row {
  display: inline-flex;
  gap: 14rpx;
  padding: 0 24rpx 8rpx;
}

.memory-chip {
  width: 196rpx;
  padding: 12rpx 12rpx 14rpx;
  border: 2rpx solid rgba(215, 102, 137, 0.18);
  border-radius: 8rpx 20rpx 16rpx 10rpx;
  background: var(--paper);
  box-shadow: 2rpx 3rpx 0 var(--sakura-shadow);
  text-align: left;
}

.memory-chip--polaroid {
  background: #fffdf9;
}

.memory-chip--note {
  background: var(--paper-warm);
}

.memory-chip__stage {
  position: relative;
  width: 100%;
  height: 132rpx;
  overflow: hidden;
  border-radius: 6rpx;
  background: var(--gray-bg);
}

.memory-chip__photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.memory-chip__icon {
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  border-radius: 6rpx;
  background: var(--primary-bg);
}

.memory-chip__year,
.memory-chip__title {
  display: block;
}

.memory-chip__year {
  margin-top: 10rpx;
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
}

.memory-chip__title {
  margin-top: 4rpx;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline-filters {
  width: 100%;
  margin-bottom: 22rpx;
  white-space: nowrap;
}

.timeline-filters__row {
  display: inline-flex;
  gap: 12rpx;
  padding: 0 4rpx 6rpx;
}

.timeline-filter {
  padding: 12rpx 24rpx;
  border: 2rpx solid rgba(215, 102, 137, 0.16);
  border-radius: 999rpx;
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 24rpx;
  box-shadow: 1rpx 2rpx 0 rgba(215, 102, 137, 0.08);
}

.timeline-filter--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary);
  font-weight: 700;
}

.timeline-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 72rpx 32rpx 44rpx;
  color: var(--text-secondary);
  text-align: center;
}

.timeline-state__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
}

.timeline-state__desc {
  max-width: 500rpx;
  font-size: 23rpx;
  line-height: 1.6;
}

.timeline-state__action {
  margin-top: 10rpx;
  padding: 14rpx 36rpx;
  border: 0;
  border-radius: 8rpx 20rpx 18rpx 10rpx;
  background: var(--primary);
  color: #fff;
  font-size: 24rpx;
}

.timeline-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.timeline-month {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  margin-bottom: 10rpx;
}

.timeline-month__label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 4rpx 8rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 800;
}

.timeline-card {
  position: relative;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  text-align: left;
}

.timeline-card--polaroid {
  padding: 28rpx 18rpx 16rpx;
  background: #fffdf9;
}

.timeline-card--note {
  padding: 28rpx 20rpx 16rpx;
}

.timeline-card--tilt {
  transform: rotate(0.2deg);
}

.timeline-card__deco {
  position: absolute;
  right: 16rpx;
  top: 14rpx;
  pointer-events: none;
}

.polaroid__stage {
  position: relative;
  width: 100%;
  height: 360rpx;
  overflow: hidden;
  border: 2rpx solid rgba(215, 102, 137, 0.12);
  border-radius: 8rpx 18rpx 12rpx 10rpx;
  background: var(--gray-bg);
  box-shadow: inset 0 0 0 10rpx rgba(255, 255, 255, 0.55);
}

.polaroid__photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.polaroid__badge {
  position: absolute;
  right: 14rpx;
  bottom: 14rpx;
  z-index: 1;
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(57, 35, 44, 0.62);
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
}

.polaroid__body {
  padding: 14rpx 6rpx 2rpx;
}

.note-card {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.note-card__icon {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 12rpx 22rpx 16rpx 10rpx;
  background: var(--primary-bg);
}

.note-card__body {
  min-width: 0;
  flex: 1;
}

.timeline-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.timeline-card__kind {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--primary);
  font-weight: 700;
}

.timeline-card__title {
  display: block;
  margin-top: 10rpx;
  font-size: 29rpx;
  font-weight: 800;
}

.timeline-card__summary {
  display: -webkit-box;
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.timeline-card__summary--one {
  -webkit-line-clamp: 1;
}

.timeline-card__foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 14rpx;
  margin-top: 12rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.timeline-more {
  min-height: 64rpx;
  margin-top: 8rpx;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-align: center;
}

.timeline-more button {
  border: 0;
  background: transparent;
  color: var(--primary);
  font-size: 22rpx;
}
</style>
