<template>
  <page-shell show-back back-title="更新公告">
    <view class="announcement-page">
      <view class="announcement-heading">
        <line-icon name="note" size="82rpx" />
        <view>
          <text class="announcement-heading__title">更新公告</text>
          <text class="announcement-heading__desc">每次版本更新，我们都会把变化写在这里</text>
        </view>
      </view>

      <view v-if="isLoading" class="announcement-state journal-card">
        <text>正在读取公告</text>
      </view>
      <view v-else-if="error" class="announcement-state journal-card">
        <text>{{ error }}</text>
        <button class="announcement-state__action" @tap="load">重新加载</button>
      </view>
      <view v-else-if="announcements.length === 0" class="announcement-state journal-card">
        <text>暂时还没有更新公告</text>
        <text class="announcement-state__hint">有新的版本消息时，会显示在这里</text>
      </view>
      <view v-else class="announcement-list">
        <view v-for="item in announcements" :key="item.id" class="announcement-card journal-card">
          <view class="washi-strip" />
          <view class="announcement-card__meta">
            <text class="announcement-card__version">版本 v{{ item.version }}</text>
            <text>{{ formatDate(item.publishedAt) }}</text>
          </view>
          <text class="announcement-card__title">{{ item.title }}</text>
          <text class="announcement-card__content">{{ item.content }}</text>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { useAnnouncementsStore } from '../../stores/announcements'

const store = useAnnouncementsStore()
const error = ref('')
const announcements = computed(() => store.history)
const isLoading = computed(() => store.isLoading)

async function load() {
  error.value = ''
  if (!(await ensureMainPageAccess())) return
  try {
    await store.loadHistory()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '公告加载失败，请稍后重试'
  }
}

function formatDate(value: string | null) {
  if (!value) return '未发布'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

useDidShow(() => {
  void load()
})
</script>

<style lang="scss">
.announcement-page {
  min-height: 100%;
  padding: 22rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.announcement-heading {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 12rpx 8rpx 24rpx;
  color: var(--primary);
}

.announcement-heading__title,
.announcement-heading__desc {
  display: block;
}

.announcement-heading__title {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
}

.announcement-heading__desc {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.announcement-list {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.announcement-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 28rpx 28rpx 30rpx;
}

.announcement-card__meta {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-family: var(--font-num);
}

.announcement-card__version {
  color: var(--primary);
  font-weight: 700;
}

.announcement-card__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.announcement-card__content {
  color: var(--text-secondary);
  font-size: 25rpx;
  line-height: 1.7;
  white-space: pre-wrap;
}

.announcement-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
  padding: 72rpx 32rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  text-align: center;
}

.announcement-state__hint {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.announcement-state__action {
  margin: 0;
  padding: 12rpx 28rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 600;
}

.announcement-state__action::after {
  border: 0;
}
</style>
