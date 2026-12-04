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
            <text class="records-heading__title">我们的记录簿</text>
            <text class="records-heading__desc">把每一次点餐和喜欢都留在这里</text>
          </view>
          <line-icon class="records-heading__heart" name="heart-like" size="46rpx" />
        </view>

        <view class="records-book journal-card">
          <view class="washi-strip" />
          <line-icon class="records-book__corner" name="deco-corner" size="120rpx" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="heart-like" size="50rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__title">一起留下的生活刻度</text>
            </view>
          </view>
          <line-icon class="records-divider" name="deco-divider-line" size="360rpx" />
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
            <line-icon name="deco-petal" size="32rpx" />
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
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.records-content {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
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
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

.records-heading__copy,
.card-header__copy {
  min-width: 0;
  flex: 1;
}

.records-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 36rpx;
  font-weight: 600;
}

.records-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.records-heading__heart {
  position: absolute;
  right: 4rpx;
  top: 4rpx;
  opacity: 0.72;
  pointer-events: none;
}

.records-book {
  position: relative;
  overflow: hidden;
}

.records-book__corner {
  display: none;
}

.card-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 32rpx 28rpx 0;
  color: var(--text);
}

.card-header__stamp {
  display: flex;
  width: 66rpx;
  height: 66rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.card-header__title {
  font-size: 29rpx;
  font-weight: 600;
}

.records-divider {
  display: none;
}

.stats-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18rpx;
  padding: 26rpx 28rpx 28rpx;
}

.stat-item {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 204rpx;
  box-sizing: border-box;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 20rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
}

.stat-item__icon {
  position: absolute;
  right: 16rpx;
  top: 14rpx;
  opacity: 0.84;
  pointer-events: none;
}

.stat-item__num {
  max-width: 100%;
  font-family: var(--font-num);
  font-size: 54rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--primary-strong);
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.stat-item__label {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  font-weight: 600;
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
