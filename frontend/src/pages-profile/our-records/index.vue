<template>
  <page-shell show-back back-title="我们的记录">
    <view class="records-page">
      <view v-if="isLoading" class="records-state">
        <view class="records-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="records-state__icon" name="note-journal" size="84rpx" />
          <text class="records-state__title">正在翻找我们的记录…</text>
          <text class="records-state__desc">一起留下的小事，很快就整理好</text>
        </view>
      </view>

      <view v-else-if="error" class="records-state">
        <view class="records-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="records-state__icon" name="info" size="82rpx" />
          <text class="records-state__title">记录簿暂时没打开</text>
          <text class="records-state__desc">{{ error }}</text>
          <button class="records-state__action" @tap="loadData">重新翻开</button>
        </view>
      </view>

      <view v-else class="records-content">
        <!-- 顶部樱花丝绒概览 -->
        <view class="records-heading journal-card">
          <view class="washi-strip" />
          <view class="records-heading__orb" />
          <view class="records-heading__icon">
            <line-icon name="note-journal" size="64rpx" />
          </view>
          <view class="records-heading__copy">
            <text class="records-heading__title">我们的记录簿</text>
            <text class="records-heading__desc">把每一次点餐、点评和拍下的照片留成刻度</text>
          </view>
        </view>

        <!-- 四格核心统计 -->
        <view class="records-book journal-card">
          <view class="washi-strip" />
          <line-icon class="records-book__corner" name="deco-corner" size="112rpx" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="heart-like" size="42rpx" />
            </view>
            <text class="card-header__title">一起留下的生活刻度</text>
          </view>

          <view class="stats-grid">
            <view class="stat-item stat-item--orders">
              <line-icon class="stat-item__icon" name="orders" size="52rpx" />
              <text class="stat-item__num">{{ stats?.totalOrders ?? 0 }}</text>
              <text class="stat-item__label">总订单</text>
              <text class="stat-item__note">共同点过的餐</text>
            </view>
            <view class="stat-item stat-item--done">
              <line-icon class="stat-item__icon" name="check-done" size="52rpx" />
              <text class="stat-item__num">{{ stats?.completedOrders ?? 0 }}</text>
              <text class="stat-item__label">已完成</text>
              <text class="stat-item__note">好好吃完的餐</text>
            </view>
            <view class="stat-item stat-item--reviews">
              <line-icon class="stat-item__icon" name="history-file" size="52rpx" />
              <text class="stat-item__num">{{ stats?.totalReviews ?? 0 }}</text>
              <text class="stat-item__label">菜品记录</text>
              <text class="stat-item__note">写下来的心情</text>
            </view>
            <view class="stat-item stat-item--photos">
              <line-icon class="stat-item__icon" name="photo-frame" size="52rpx" />
              <text class="stat-item__num">{{ stats?.photoReviews ?? 0 }}</text>
              <text class="stat-item__label">照片记录</text>
              <text class="stat-item__note">拍下来的瞬间</text>
            </view>
          </view>

          <view class="records-book__footer">
            <line-icon name="deco-petal" size="28rpx" />
            <text>以后还会有更多页，慢慢一起填满</text>
          </view>
        </view>

        <!-- 快捷跳转入口 -->
        <view class="records-shortcuts">
          <text class="records-shortcuts__title">继续翻看这些回忆</text>
          <view class="records-shortcut-group journal-card">
            <button class="shortcut-row" hover-class="shortcut-row--pressed" @tap="openTimeline">
              <view class="shortcut-row__icon">
                <line-icon name="journal-timeline" size="42rpx" />
              </view>
              <view class="shortcut-row__body">
                <text class="shortcut-row__title">翻开我们的时光线</text>
                <text class="shortcut-row__desc">按月份回看拍立得照片与回应</text>
              </view>
              <line-icon class="shortcut-row__arrow" name="arrow-right" size="26rpx" />
            </button>

            <button class="shortcut-row" hover-class="shortcut-row--pressed" @tap="openWeekly">
              <view class="shortcut-row__icon shortcut-row__icon--accent">
                <line-icon name="weekly-journal" size="42rpx" />
              </view>
              <view class="shortcut-row__body">
                <text class="shortcut-row__title">翻看情侣周记</text>
                <text class="shortcut-row__desc">每周自动整理的小家生活总结</text>
              </view>
              <line-icon class="shortcut-row__arrow" name="arrow-right" size="26rpx" />
            </button>

            <button class="shortcut-row" hover-class="shortcut-row--pressed" @tap="openOrders">
              <view class="shortcut-row__icon shortcut-row__icon--warm">
                <line-icon name="orders" size="42rpx" />
              </view>
              <view class="shortcut-row__body">
                <text class="shortcut-row__title">查看全部订单</text>
                <text class="shortcut-row__desc">回味点过的每一顿与未评价菜品</text>
              </view>
              <line-icon class="shortcut-row__arrow" name="arrow-right" size="26rpx" />
            </button>
          </view>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import {
  JOURNAL_TIMELINE_ROUTE,
  ORDERS_ROUTE,
  WEEKLY_JOURNAL_ROUTE
} from '../../constants/navigation'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { switchPrimaryTab } from '../../utils/navigation'

const householdSpaceStore = useHouseholdSpaceStore()
const isLoading = ref(false)
const error = ref<string | null>(null)

const stats = computed(() => householdSpaceStore.space?.stats)

async function loadData () {
  isLoading.value = true
  error.value = null
  try {
    await ensureMainPageAccess()
    await householdSpaceStore.loadSpace()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    isLoading.value = false
  }
}

function openTimeline () {
  triggerLightHaptic()
  Taro.navigateTo({ url: JOURNAL_TIMELINE_ROUTE })
}

function openWeekly () {
  triggerLightHaptic()
  Taro.navigateTo({ url: WEEKLY_JOURNAL_ROUTE })
}

function openOrders () {
  triggerLightHaptic()
  void switchPrimaryTab(ORDERS_ROUTE)
}

if (!householdSpaceStore.space) {
  void loadData()
}
</script>

<style lang="scss">
.records-page {
  min-height: 100%;
  padding: 16rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.records-state {
  padding: 48rpx 0;
}

.records-state__paper {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 64rpx 32rpx 48rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.records-state__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
}

.records-state__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.records-state__action {
  height: 68rpx;
  margin-top: 10rpx;
  padding: 0 34rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
}

.records-state__action::after,
.shortcut-row::after {
  border: 0;
}

.records-content {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.records-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.records-heading__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 190rpx;
  height: 190rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.records-heading__icon {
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

.records-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.records-heading__title {
  display: block;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.records-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.records-book {
  position: relative;
  overflow: hidden;
  padding: 26rpx 24rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.records-book__corner {
  position: absolute;
  right: -12rpx;
  bottom: -12rpx;
  opacity: 0.28;
  pointer-events: none;
}

.card-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.card-header__stamp {
  display: flex;
  width: 60rpx;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
  background: var(--primary-bg);
}

.card-header__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.stats-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 22rpx 14rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
  text-align: center;
}

.stat-item--done {
  background: var(--accent-bg);
}

.stat-item--photos {
  background: var(--primary-bg);
}

.stat-item__num {
  margin-top: 4rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 46rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.stat-item--done .stat-item__num {
  color: var(--accent-strong);
}

.stat-item__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.stat-item__note {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.records-book__footer {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed var(--border-soft);
  color: var(--text-tertiary);
  font-size: 21rpx;
}

/* 快捷跳转 */
.records-shortcuts {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.records-shortcuts__title {
  padding: 0 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 700;
}

.records-shortcut-group {
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.shortcut-row {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 16rpx;
  margin: 0;
  padding: 22rpx;
  border-radius: 0;
  background: transparent;
  line-height: 1.3;
  text-align: left;
}

.shortcut-row + .shortcut-row::before {
  content: '';
  position: absolute;
  top: 0;
  right: 22rpx;
  left: 96rpx;
  height: 1rpx;
  background: var(--border-soft);
}

.shortcut-row--pressed {
  background: var(--paper-warm);
}

.shortcut-row__icon {
  display: flex;
  width: 66rpx;
  height: 66rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.shortcut-row__icon--accent {
  background: var(--accent-bg);
}

.shortcut-row__icon--warm {
  background: var(--paper-warm);
}

.shortcut-row__body {
  min-width: 0;
  flex: 1;
}

.shortcut-row__title {
  display: block;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.shortcut-row__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.shortcut-row__arrow {
  flex-shrink: 0;
  opacity: 0.55;
}
</style>
