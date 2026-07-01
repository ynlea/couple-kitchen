<template>
  <page-shell current-tab="discover">
    <text class="section-title">今日推荐</text>
    <view class="rec-card">
      <view class="rec-card__inner">
        <text class="rec-card__icon">😊</text>
        <text class="rec-card__title">{{ content.discoverHighlight.title }}</text>
        <text class="rec-card__subtitle">{{ content.discoverHighlight.subtitle }}</text>
        <button class="btn-submit">{{ content.discoverActionLabel }}</button>
      </view>
    </view>

    <text class="section-title">心情推荐</text>
    <view class="mood-grid">
      <view v-for="mood in content.moodCards" :key="mood.id" class="mood-card">
        <text class="mood-card__icon">{{ mood.icon }}</text>
        <text class="mood-card__label">{{ mood.label }}</text>
      </view>
    </view>

    <text class="section-title">今日特色</text>
    <view class="discover-banner">{{ content.discoverFeature }}</view>
    <view class="discover-spacer" />
  </page-shell>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import PageShell from '../../components/page-shell/index.vue'
import { getDiscoverContent } from '../../services/profile'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const content = getDiscoverContent()

useDidShow(() => {
  void ensureMainPageAccess()
})
</script>

<style lang="scss">
.rec-card {
  padding: 0 32rpx;
}

.rec-card__inner {
  position: relative;
  padding: 40rpx 32rpx;
  text-align: center;
  background: var(--card);
}

.rec-card__inner::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 44rpx 44rpx 12rpx;
  box-shadow: 6rpx 6rpx 0 rgba(240, 150, 180, 0.1);
  pointer-events: none;
}

.rec-card__icon,
.rec-card__title,
.rec-card__subtitle {
  position: relative;
  z-index: 1;
  display: block;
}

.rec-card__icon {
  font-size: 72rpx;
}

.rec-card__title {
  margin-top: 8rpx;
  font-size: 32rpx;
  font-weight: 600;
  color: var(--text);
}

.rec-card__subtitle {
  margin: 8rpx 0 20rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.btn-submit {
  position: relative;
  z-index: 1;
  padding: 16rpx 32rpx;
  border: 5rpx solid var(--primary);
  border-radius: 20rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.15);
}

.mood-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  padding: 0 32rpx;
}

.mood-card {
  position: relative;
  padding: 32rpx 16rpx;
  text-align: center;
  background: var(--card);
}

.mood-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.1);
  pointer-events: none;
}

.mood-card__icon,
.mood-card__label {
  position: relative;
  z-index: 1;
  display: block;
}

.mood-card__icon {
  font-size: 56rpx;
}

.mood-card__label {
  margin-top: 12rpx;
  font-size: 26rpx;
  color: var(--text);
  font-weight: 500;
}

.discover-banner {
  margin: 0 32rpx;
  padding: 56rpx 24rpx;
  border-radius: 12rpx 40rpx 40rpx 12rpx;
  background: linear-gradient(135deg, var(--primary-light), var(--primary));
  color: #fff;
  text-align: center;
  font-size: 30rpx;
  font-weight: 700;
  box-shadow: 6rpx 6rpx 0 rgba(240, 150, 180, 0.15);
}

.discover-spacer {
  height: 32rpx;
}
</style>
