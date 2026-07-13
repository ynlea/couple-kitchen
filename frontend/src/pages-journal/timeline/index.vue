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

      <view v-if="onThisDay.length" class="memory-strip journal-card">
        <view class="washi-strip" />
        <view class="memory-strip__head">
          <line-icon name="calendar-date" size="42rpx" />
          <text>历史上的今天</text>
        </view>
        <scroll-view class="memory-strip__scroll" :scroll-x="true">
          <view class="memory-strip__row">
            <button
              v-for="item in onThisDay"
              :key="item.id"
              class="memory-chip"
              @tap="openEvent(item.id)"
            >
              <text class="memory-chip__year">{{ getYear(item.occurredAt) }}</text>
              <text class="memory-chip__title">{{ item.title }}</text>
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
        <button class="timeline-state__action" @tap="journalStore.reload()">重新加载</button>
      </view>

      <view v-else-if="!journalStore.items.length" class="timeline-state journal-card">
        <view class="washi-strip" />
        <line-icon name="photo-frame" size="86rpx" />
        <text class="timeline-state__title">第一页还留着空白</text>
        <text class="timeline-state__desc">完成一次点餐或写下菜品评价后，回忆会自动来到这里</text>
      </view>

      <view v-else class="timeline-list">
        <view v-for="item in journalStore.items" :key="item.id" class="timeline-entry">
          <view class="timeline-entry__rail">
            <view class="timeline-entry__dot" />
          </view>
          <button class="timeline-card journal-card" @tap="openEvent(item.id)">
            <view class="washi-strip" />
            <line-icon class="timeline-card__petal" name="sakura-petal" size="34rpx" />
            <view class="timeline-card__meta">
              <view class="timeline-card__kind">
                <line-icon :name="getEventIcon(item.kind)" size="38rpx" />
                <text>{{ getKindLabel(item.kind) }}</text>
              </view>
              <text>{{ formatDate(item.occurredAt) }}</text>
            </view>
            <text class="timeline-card__title">{{ item.title }}</text>
            <text v-if="item.summary" class="timeline-card__summary">{{ item.summary }}</text>
            <view v-if="getPreviewImages(item).length" class="timeline-card__photos">
              <image
                v-for="photo in getPreviewImages(item)"
                :key="photo"
                class="timeline-card__photo"
                :src="photo"
                mode="aspectFill"
                :lazy-load="true"
              />
            </view>
            <view class="timeline-card__foot">
              <text v-if="item.supplements.length">{{ item.supplements.length }} 份补充</text>
              <text v-if="getReactionCount(item)">{{ getReactionCount(item) }} 个回应</text>
              <line-icon name="arrow-right" size="32rpx" />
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
import { ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { buildJournalTimelineDetailRoute } from '../../constants/navigation'
import { useJournalEventsStore } from '../../stores/journal-events'
import type { IconName } from '../../constants/icons'
import type { JournalEvent, JournalEventFilter, JournalEventKind } from '../../types/journal-event'
import { JOURNAL_EVENT_FILTERS } from '../../types/journal-event'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const journalStore = useJournalEventsStore()
const onThisDay = ref<JournalEvent[]>([])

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

function selectFilter (filter: JournalEventFilter) {
  if (journalStore.activeFilter === filter) return
  void journalStore.reload(filter)
}

function openEvent (eventId: string) {
  Taro.navigateTo({ url: buildJournalTimelineDetailRoute(eventId) })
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

function getPreviewImages (event: JournalEvent) {
  return event.supplements.flatMap(item => item.images.map(image => image.url)).slice(0, 3)
}

function getReactionCount (event: JournalEvent) {
  return event.reactions.reduce((total, item) => total + item.count, 0)
}

function formatDate (value: string) {
  const date = new Date(value)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
}

function getYear (value: string) {
  return new Date(value).getFullYear()
}
</script>

<style lang="scss">
.timeline-page { min-height: 100%; padding: 12rpx 28rpx calc(52rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.timeline-heading { position: relative; display: flex; align-items: center; gap: 18rpx; padding: 4rpx 8rpx 20rpx; }
.timeline-heading__copy { min-width: 0; flex: 1; }
.timeline-heading__eyebrow { display: block; color: var(--primary); font-size: 19rpx; font-weight: 700; }
.timeline-heading__title { display: block; color: var(--text); font-size: 38rpx; font-weight: 800; }
.timeline-heading__desc { display: block; margin-top: 4rpx; color: var(--text-secondary); font-size: 22rpx; }
.timeline-heading__flower { position: absolute; right: 0; top: -8rpx; pointer-events: none; }
.memory-strip { position: relative; margin-bottom: 22rpx; padding: 30rpx 0 18rpx; overflow: hidden; }
.memory-strip__head { display: flex; align-items: center; gap: 10rpx; padding: 0 24rpx 12rpx; color: var(--text); font-size: 25rpx; font-weight: 700; }
.memory-strip__scroll { width: 100%; white-space: nowrap; }
.memory-strip__row { display: inline-flex; gap: 14rpx; padding: 0 24rpx 8rpx; }
.memory-chip { width: 230rpx; padding: 16rpx; border: 2rpx dashed var(--border); border-radius: 8rpx 20rpx 16rpx 10rpx; background: var(--paper-warm); text-align: left; }
.memory-chip__year, .memory-chip__title { display: block; }
.memory-chip__year { color: var(--primary); font-size: 20rpx; font-weight: 700; }
.memory-chip__title { margin-top: 4rpx; overflow: hidden; color: var(--text); font-size: 23rpx; text-overflow: ellipsis; white-space: nowrap; }
.timeline-filters { width: 100%; margin-bottom: 22rpx; white-space: nowrap; }
.timeline-filters__row { display: inline-flex; gap: 14rpx; padding: 0 4rpx 6rpx; }
.timeline-filter { padding: 13rpx 24rpx; border: 0; border-bottom: 4rpx solid transparent; background: transparent; color: var(--text-secondary); font-size: 24rpx; }
.timeline-filter--active { border-bottom-color: var(--primary); color: var(--primary); font-weight: 700; }
.timeline-state { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 72rpx 32rpx 44rpx; color: var(--text-secondary); text-align: center; }
.timeline-state__title { color: var(--text); font-size: 29rpx; font-weight: 700; }
.timeline-state__desc { max-width: 500rpx; font-size: 23rpx; line-height: 1.6; }
.timeline-state__action { margin-top: 10rpx; padding: 14rpx 36rpx; border: 0; border-radius: 8rpx 20rpx 18rpx 10rpx; background: var(--primary); color: #fff; font-size: 24rpx; }
.timeline-list { position: relative; }
.timeline-entry { display: grid; grid-template-columns: 34rpx minmax(0, 1fr); }
.timeline-entry__rail { position: relative; }
.timeline-entry__rail::after { content: ''; position: absolute; left: 14rpx; top: 22rpx; bottom: -26rpx; border-left: 2rpx dashed rgba(215, 102, 137, 0.4); }
.timeline-entry:last-child .timeline-entry__rail::after { display: none; }
.timeline-entry__dot { position: absolute; z-index: 1; left: 7rpx; top: 20rpx; width: 16rpx; height: 16rpx; border: 4rpx solid var(--paper); border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 2rpx var(--primary); }
.timeline-card { position: relative; width: 100%; min-width: 0; margin-bottom: 24rpx; padding: 34rpx 24rpx 22rpx; overflow: hidden; color: var(--text); text-align: left; }
.timeline-entry:nth-child(even) .timeline-card { transform: rotate(0.25deg); }
.timeline-card__petal { position: absolute; right: 18rpx; top: 18rpx; pointer-events: none; }
.timeline-card__meta { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; color: var(--text-tertiary); font-size: 21rpx; }
.timeline-card__kind { display: flex; align-items: center; gap: 8rpx; color: var(--primary); font-weight: 700; }
.timeline-card__title { display: block; margin-top: 14rpx; font-size: 29rpx; font-weight: 800; }
.timeline-card__summary { display: -webkit-box; margin-top: 8rpx; overflow: hidden; color: var(--text-secondary); font-size: 23rpx; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.timeline-card__photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8rpx; margin-top: 16rpx; }
.timeline-card__photo { width: 100%; aspect-ratio: 1; border-radius: 6rpx; background: var(--gray-bg); }
.timeline-card__foot { display: flex; align-items: center; justify-content: flex-end; gap: 14rpx; margin-top: 16rpx; color: var(--text-tertiary); font-size: 20rpx; }
.timeline-more { min-height: 64rpx; color: var(--text-tertiary); font-size: 22rpx; text-align: center; }
.timeline-more button { border: 0; background: transparent; color: var(--primary); font-size: 22rpx; }
</style>
