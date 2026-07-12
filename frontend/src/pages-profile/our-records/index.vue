<template>
  <page-shell show-back back-title="我们的记录">
    <view class="records-page">
      <view v-if="isLoading" class="records-state">
        <view class="records-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="records-state__icon" name="note-journal" size="92rpx" />
          <text class="records-state__title">正在翻找我们的记录</text>
          <text class="records-state__desc">一起留下的小事，很快就整理好</text>
        </view>
      </view>

      <view v-else-if="error" class="records-state">
        <view class="records-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="records-state__icon" name="info" size="84rpx" />
          <text class="records-state__title">记录簿暂时没打开</text>
          <text class="records-state__desc">{{ error }}</text>
          <button class="records-state__action" @tap="loadData">重新翻开</button>
        </view>
      </view>

      <view v-else class="records-content">
        <view class="records-heading">
          <view class="records-heading__icon">
            <line-icon name="note-journal" size="94rpx" />
          </view>
          <view class="records-heading__copy">
            <text class="records-heading__eyebrow">OUR MEMORIES</text>
            <text class="records-heading__title">我们的记录簿</text>
            <text class="records-heading__desc">把每一次点餐和喜欢都留在这里</text>
          </view>
          <line-icon class="records-heading__heart" name="heart-like" size="46rpx" />
        </view>

        <view class="records-book journal-card">
          <view class="washi-strip" />
          <line-icon class="records-book__corner" name="sakura-corner" size="120rpx" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="heart-like" size="50rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">TOGETHER</text>
              <text class="card-header__title">一起留下的生活刻度</text>
            </view>
          </view>
          <line-icon class="records-divider" name="page-divider-flower-line" size="360rpx" />
          <view class="stats-grid">
            <view class="stat-item stat-item--orders">
              <line-icon class="stat-item__icon" name="orders" size="62rpx" />
              <text class="stat-item__num">{{ stats?.totalOrders ?? 0 }}</text>
              <text class="stat-item__label">总订单</text>
              <text class="stat-item__note">共同点过的餐</text>
            </view>
            <view class="stat-item stat-item--done">
              <line-icon class="stat-item__icon" name="check-done" size="62rpx" />
              <text class="stat-item__num">{{ stats?.completedOrders ?? 0 }}</text>
              <text class="stat-item__label">已完成</text>
              <text class="stat-item__note">好好吃完的餐</text>
            </view>
            <view class="stat-item stat-item--reviews">
              <line-icon class="stat-item__icon" name="history-file" size="62rpx" />
              <text class="stat-item__num">{{ stats?.totalReviews ?? 0 }}</text>
              <text class="stat-item__label">菜品记录</text>
              <text class="stat-item__note">写下来的心情</text>
            </view>
            <view class="stat-item stat-item--photos">
              <line-icon class="stat-item__icon" name="photo-frame" size="62rpx" />
              <text class="stat-item__num">{{ stats?.photoReviews ?? 0 }}</text>
              <text class="stat-item__label">照片记录</text>
              <text class="stat-item__note">拍下来的瞬间</text>
            </view>
          </view>
          <view class="records-book__footer">
            <line-icon name="sakura-petal" size="32rpx" />
            <text>以后还会有更多页</text>
          </view>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { ensureMainPageAccess } from '../../utils/auth-routing'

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

// Load data if not already loaded
if (!householdSpaceStore.space) {
  void loadData()
}
</script>

<style lang="scss">
.records-page {
  min-height: 100%;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.records-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72rpx 0;
}

.records-state__paper {
  position: relative;
  display: flex;
  width: 100%;
  box-sizing: border-box;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 76rpx 32rpx 44rpx;
  overflow: hidden;
}

.records-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.records-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  text-align: center;
}

.records-state__icon {
  color: var(--text-tertiary);
}

.records-state__action {
  margin-top: 12rpx;
  padding: 16rpx 48rpx;
  border: none;
  border-radius: 12rpx 28rpx 28rpx 12rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
}

.records-content {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.records-heading {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 20rpx;
  padding: 4rpx 12rpx 12rpx;
}

.records-heading__icon {
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  transform: rotate(-4deg);
}

.records-heading__copy,
.card-header__copy {
  min-width: 0;
  flex: 1;
}

.records-heading__eyebrow,
.card-header__caption {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.records-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.records-heading__desc {
  display: block;
  margin-top: 5rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.records-heading__heart {
  position: absolute;
  right: 0;
  top: -4rpx;
  transform: rotate(12deg);
  pointer-events: none;
}

.records-book {
  position: relative;
  overflow: hidden;
  transform: rotate(-0.2deg);
}

.records-book__corner {
  position: absolute;
  right: -20rpx;
  bottom: -18rpx;
  opacity: 0.32;
  pointer-events: none;
}

.card-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 36rpx 30rpx 0;
  color: var(--text);
}

.card-header__stamp {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed rgba(215, 102, 137, 0.48);
  border-radius: 18rpx 12rpx 20rpx 14rpx;
  background: var(--primary-bg);
  transform: rotate(-3deg);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 600;
}

.records-divider {
  position: relative;
  z-index: 1;
  display: block;
  width: 360rpx;
  height: 36rpx;
  margin: 18rpx auto 0;
  opacity: 0.66;
  pointer-events: none;
}

.stats-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22rpx 18rpx;
  padding: 20rpx 28rpx 28rpx;
}

.stat-item {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 214rpx;
  box-sizing: border-box;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 20rpx 20rpx 18rpx;
  border: 2rpx solid rgba(194, 142, 114, 0.2);
  background: var(--paper-warm);
  box-shadow: 3rpx 4rpx 0 rgba(223, 111, 145, 0.12);
}

.stat-item--orders {
  border-radius: 10rpx 26rpx 18rpx 14rpx;
  transform: rotate(-1.2deg);
}

.stat-item--done {
  border-radius: 24rpx 10rpx 20rpx 14rpx;
  transform: rotate(1deg) translateY(5rpx);
}

.stat-item--reviews {
  border-radius: 18rpx 24rpx 10rpx 16rpx;
  transform: rotate(0.8deg);
}

.stat-item--photos {
  border-radius: 12rpx 18rpx 24rpx 10rpx;
  transform: rotate(-0.8deg) translateY(5rpx);
}

.stat-item__icon {
  position: absolute;
  right: 14rpx;
  top: 12rpx;
  opacity: 0.84;
  transform: rotate(4deg);
  pointer-events: none;
}

.stat-item__num {
  max-width: 100%;
  font-size: 52rpx;
  font-weight: 800;
  color: var(--primary);
  overflow-wrap: anywhere;
}

.stat-item__label {
  display: block;
  margin-top: 2rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--text);
}

.stat-item__note {
  display: block;
  margin-top: 4rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
}

.records-book__footer {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 0 24rpx 28rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

@media (max-width: 360px) {
  .records-page {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }

  .stats-grid {
    gap: 18rpx 14rpx;
    padding-right: 20rpx;
    padding-left: 20rpx;
  }

  .stat-item {
    min-height: 206rpx;
    padding-right: 16rpx;
    padding-left: 16rpx;
  }
}
</style>
