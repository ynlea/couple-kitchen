<template>
  <page-shell show-back back-title="我们的记录">
    <view class="records-page">

      <view v-if="isLoading" class="records-state">
        <line-icon class="records-state__icon" name="heart" size="72rpx" />
        <text>加载中…</text>
      </view>

      <view v-else-if="error" class="records-state">
        <line-icon class="records-state__icon" name="info" size="72rpx" />
        <text>{{ error }}</text>
        <button class="records-state__action" @tap="loadData">重试</button>
      </view>

      <view v-else class="records-content">
        <view class="journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <line-icon name="heart" size="40rpx" />
            <text class="card-header__title">我们一起留下的记录</text>
          </view>
          <view class="stats-grid">
            <view class="stat-item">
              <text class="stat-item__num">{{ stats?.totalOrders ?? 0 }}</text>
              <text class="stat-item__label">总订单</text>
            </view>
            <view class="stat-item">
              <text class="stat-item__num">{{ stats?.completedOrders ?? 0 }}</text>
              <text class="stat-item__label">已完成</text>
            </view>
            <view class="stat-item">
              <text class="stat-item__num">{{ stats?.totalReviews ?? 0 }}</text>
              <text class="stat-item__label">菜品记录</text>
            </view>
            <view class="stat-item">
              <text class="stat-item__num">{{ stats?.photoReviews ?? 0 }}</text>
              <text class="stat-item__label">照片记录</text>
            </view>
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
  min-height: 100vh;
  padding: 0 32rpx 40rpx;
  background: var(--bg);
}

.records-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  padding: 120rpx 0;
  color: var(--text-secondary);
  font-size: 28rpx;
}

.records-state__icon {
  color: var(--text-tertiary);
}

.records-state__action {
  margin-top: 16rpx;
  padding: 16rpx 48rpx;
  border: none;
  border-radius: 32rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
}

.records-content {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 32rpx 32rpx 0;
  color: var(--text);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 600;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24rpx;
  padding: 32rpx;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 28rpx 16rpx;
  background: var(--paper-warm);
  border-radius: 16rpx 32rpx 32rpx 16rpx;
}

.stat-item__num {
  font-size: 48rpx;
  font-weight: 800;
  color: var(--primary);
}

.stat-item__label {
  font-size: 24rpx;
  color: var(--text-secondary);
}
</style>
