<template>
  <page-shell show-back back-title="我们的时光线" @scrolltolower="journalStore.loadMore">
    <view class="timeline-page">
      <!-- 顶部樱花丝绒概览 -->
      <view class="timeline-heading journal-card">
        <view class="washi-strip" />
        <view class="timeline-heading__orb" />
        <view class="timeline-heading__icon">
          <line-icon name="journal-timeline" size="64rpx" />
        </view>
        <view class="timeline-heading__copy">
          <text class="timeline-heading__title">一起生活的痕迹</text>
          <text class="timeline-heading__desc">
            {{ journalStore.items.length > 0 ? `已翻开 ${journalStore.items.length} 页回忆，按月份慢慢珍藏` : '真实发生的小事，会慢慢长成回忆' }}
          </text>
        </view>
      </view>

      <!-- 历史上的今天 -->
      <view v-if="onThisDayCards.length" class="memory-strip journal-card">
        <view class="washi-strip" />
        <view class="memory-strip__head">
          <line-icon name="calendar-date" size="36rpx" />
          <text class="memory-strip__title">历史上的今天</text>
          <text class="memory-strip__count">{{ onThisDayCards.length }} 页</text>
        </view>
        <scroll-view class="memory-strip__scroll" :scroll-x="true" :show-scrollbar="false">
          <view class="memory-strip__row">
            <view
              v-for="card in onThisDayCards"
              :key="card.id"
              :class="['memory-chip', card.coverUrl ? 'memory-chip--polaroid' : 'memory-chip--note']"
              hover-class="tl-card--pressed"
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
              <text class="memory-chip__year">{{ card.yearLabel }} 年</text>
              <text class="memory-chip__title">{{ card.title }}</text>
            </view>
          </view>
        </scroll-view>
      </view>

      <!-- 筛选胶囊 -->
      <scroll-view class="timeline-filters" :scroll-x="true" :show-scrollbar="false">
        <view class="timeline-filters__row">
          <button
            v-for="filter in JOURNAL_EVENT_FILTERS"
            :key="filter.key || 'all'"
            :class="['timeline-filter', { 'timeline-filter--active': journalStore.activeFilter === filter.key }]"
            hover-class="tl-btn--pressed"
            @tap="selectFilter(filter.key)"
          >
            {{ filter.label }}
          </button>
        </view>
      </scroll-view>

      <!-- 状态卡片 -->
      <view v-if="journalStore.isLoading" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="journal-timeline" size="76rpx" />
        <text class="timeline-state__title">正在整理时光线…</text>
      </view>

      <view v-else-if="journalStore.error && !journalStore.items.length" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="timeline-state__title">{{ journalStore.error }}</text>
        <button class="timeline-state__action" @tap="retryPage">重新加载</button>
      </view>

      <view v-else-if="!journalStore.items.length" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="photo-frame" size="82rpx" />
        <text class="timeline-state__title">第一页还留着空白</text>
        <text class="timeline-state__desc">完成一次点餐、写下菜品评价或纪念日后，回忆会自动来到这里</text>
      </view>

      <!-- 单列拍立得手帐墙 -->
      <view v-else class="timeline-list">
        <view v-for="section in monthSections" :key="section.key" class="timeline-month">
          <view class="timeline-month__head">
            <view class="timeline-month__label">
              <line-icon name="deco-journal-tape" size="38rpx" />
              <text>{{ section.label }}</text>
            </view>
            <text class="timeline-month__count">{{ section.cards.length }} 页</text>
          </view>

          <view
            v-for="card in section.cards"
            :key="card.id"
            :class="[
              'timeline-card',
              'journal-card',
              card.coverUrl ? 'timeline-card--polaroid' : 'timeline-card--note'
            ]"
            hover-class="tl-card--pressed"
            @tap="openEvent(card.id)"
          >
            <view class="washi-strip" />

            <!-- 拍立得照片卡 -->
            <view v-if="getCardImageSrc(card)" class="polaroid">
              <view class="polaroid__frame">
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
              </view>

              <view class="polaroid__body">
                <view class="timeline-card__meta">
                  <view class="timeline-card__kind">
                    <line-icon :name="card.icon" size="28rpx" />
                    <text>{{ card.kindLabel }}</text>
                  </view>
                  <text class="timeline-card__date">{{ card.dateLabel }}</text>
                </view>
                <text class="timeline-card__title">{{ card.title }}</text>
                <text v-if="card.summary" class="timeline-card__summary timeline-card__summary--one">
                  {{ card.summary }}
                </text>
                <view class="timeline-card__foot">
                  <view class="timeline-card__pills">
                    <text v-if="card.supplementCount" class="timeline-card__pill">
                      {{ card.supplementCount }} 份补充
                    </text>
                    <text v-if="card.reactionCount" class="timeline-card__pill timeline-card__pill--accent">
                      {{ card.reactionCount }} 个回应
                    </text>
                  </view>
                  <line-icon class="timeline-card__arrow" name="arrow-right" size="26rpx" />
                </view>
              </view>
            </view>

            <!-- 纯文字小记卡 -->
            <view v-else class="note-card">
              <view class="note-card__icon">
                <line-icon :name="card.icon" size="42rpx" />
              </view>
              <view class="note-card__body">
                <view class="timeline-card__meta">
                  <view class="timeline-card__kind">
                    <text>{{ card.kindLabel }}</text>
                  </view>
                  <text class="timeline-card__date">{{ card.dateLabel }}</text>
                </view>
                <text class="timeline-card__title">{{ card.title }}</text>
                <text v-if="card.summary" class="timeline-card__summary">{{ card.summary }}</text>
                <view class="timeline-card__foot">
                  <view class="timeline-card__pills">
                    <text v-if="card.supplementCount" class="timeline-card__pill">
                      {{ card.supplementCount }} 份补充
                    </text>
                    <text v-if="card.reactionCount" class="timeline-card__pill timeline-card__pill--accent">
                      {{ card.reactionCount }} 个回应
                    </text>
                  </view>
                  <line-icon class="timeline-card__arrow" name="arrow-right" size="26rpx" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <view class="timeline-more">
          <text v-if="journalStore.isLoadingMore">正在翻下一页…</text>
          <button v-else-if="journalStore.error" class="timeline-more__retry" @tap="journalStore.loadMore">
            加载失败，点此重试
          </button>
          <text v-else-if="!journalStore.hasMore">已经翻到最早的一页啦</text>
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
import type { IconName } from '../../constants/icons'
import { buildJournalTimelineDetailRoute } from '../../constants/navigation'
import { useVariantImage } from '../../hooks/use-variant-image'
import { useJournalEventsStore } from '../../stores/journal-events'
import type { JournalEvent, JournalEventFilter, JournalEventKind } from '../../types/journal-event'
import { JOURNAL_EVENT_FILTERS } from '../../types/journal-event'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface TimelineCardView {
  id: string
  title: string
  summary: string | null
  kindLabel: string
  icon: IconName
  dateLabel: string
  yearLabel: string
  coverUrl: string
  extraCount: number
  supplementCount: number
  reactionCount: number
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
    const card = toCardView(item)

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

const onThisDayCards = computed(() => onThisDay.value.map(item => toCardView(item)))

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
  triggerLightHaptic()
  void journalStore.reload(filter)
}

function openEvent (eventId: string) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: buildJournalTimelineDetailRoute(eventId) })
}

function getCardImageSrc (card: TimelineCardView) {
  return getVariantImageSrc(card.coverUrl, card.id)
}

function markCardImageFailed (card: TimelineCardView) {
  markImageFailed(card.coverUrl, card.id)
}

function toCardView (event: JournalEvent): TimelineCardView {
  const previewUrls = getPreviewImages(event)
  return {
    id: event.id,
    title: event.title,
    summary: event.summary,
    kindLabel: getKindLabel(event.kind),
    icon: getEventIcon(event.kind),
    dateLabel: formatDate(event.occurredAt),
    yearLabel: getYear(event.occurredAt),
    coverUrl: previewUrls[0] ?? '',
    extraCount: Math.max(0, previewUrls.length - 1),
    supplementCount: event.supplements.length,
    reactionCount: getReactionCount(event)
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

function getReactionCount (event: JournalEvent) {
  return event.reactions.reduce((total, item) => total + item.count, 0)
}

function getMonthMeta (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return { key: 'unknown', label: '日期待定' }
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
  padding: 16rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.timeline-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.timeline-heading__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 190rpx;
  height: 190rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.timeline-heading__icon {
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

.timeline-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.timeline-heading__title {
  display: block;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.timeline-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

/* 历史上的今天 */
.memory-strip {
  position: relative;
  margin-bottom: 18rpx;
  padding: 22rpx 0 18rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.memory-strip__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 0 22rpx 14rpx;
}

.memory-strip__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.memory-strip__count {
  margin-left: auto;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.memory-strip__scroll {
  width: 100%;
  white-space: nowrap;
}

.memory-strip__row {
  display: inline-flex;
  gap: 14rpx;
  padding: 2rpx 22rpx 6rpx;
}

.memory-chip {
  display: inline-flex;
  width: 210rpx;
  flex-shrink: 0;
  flex-direction: column;
  padding: 12rpx 12rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
  box-sizing: border-box;
  white-space: normal;
}

.memory-chip__stage {
  width: 100%;
  height: 136rpx;
  overflow: hidden;
  border-radius: 12rpx;
  background: var(--paper-warm);
}

.memory-chip__photo {
  width: 100%;
  height: 100%;
}

.memory-chip__icon {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
  background: var(--primary-bg);
}

.memory-chip__year {
  margin-top: 10rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 700;
}

.memory-chip__title {
  margin-top: 4rpx;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 筛选条 */
.timeline-filters {
  width: 100%;
  margin-bottom: 18rpx;
  white-space: nowrap;
}

.timeline-filters__row {
  display: inline-flex;
  gap: 12rpx;
  padding: 4rpx 2rpx;
}

.timeline-filter {
  display: inline-flex;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.timeline-filter--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.timeline-filter::after,
.timeline-state__action::after,
.timeline-more__retry::after {
  border: 0;
}

.tl-btn--pressed {
  transform: scale(0.96);
}

.tl-card--pressed {
  transform: scale(0.99);
  opacity: 0.94;
}

.timeline-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 64rpx 28rpx 50rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.timeline-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.timeline-state__desc {
  max-width: 480rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.timeline-state__action {
  height: 66rpx;
  margin-top: 8rpx;
  padding: 0 34rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 66rpx;
}

/* 月份拍立得墙 */
.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.timeline-month {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.timeline-month__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6rpx;
}

.timeline-month__label {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 26rpx;
  font-weight: 700;
}

.timeline-month__count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.timeline-card {
  position: relative;
  overflow: hidden;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.polaroid__frame {
  position: relative;
  z-index: 2;
  padding: 10rpx 10rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.polaroid__stage {
  position: relative;
  width: 100%;
  height: 356rpx;
  overflow: hidden;
  border-radius: 12rpx;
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
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 700;
}

.polaroid__body {
  position: relative;
  z-index: 2;
  padding: 16rpx 6rpx 2rpx;
}

.note-card {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.note-card__icon {
  display: flex;
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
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
}

.timeline-card__kind {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.timeline-card__date {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

.timeline-card__title {
  display: block;
  margin-top: 12rpx;
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.35;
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
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.timeline-card__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.timeline-card__pill {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
}

.timeline-card__pill--accent {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.timeline-card__arrow {
  margin-left: auto;
  opacity: 0.55;
}

.timeline-more {
  padding: 12rpx 0 8rpx;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-align: center;
}

.timeline-more__retry {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  padding: 0 24rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
}
</style>
