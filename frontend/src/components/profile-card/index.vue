<template>
  <view class="profile-hero">
    <button class="profile-hero__edit">
      <line-icon name="edit" size="38rpx" />
    </button>
    <view class="profile-hero__avatar-wrap">
      <view class="profile-hero__avatar">
        <line-icon name="profile" size="80rpx" />
      </view>
      <view class="profile-hero__level">{{ summary.level }}</view>
    </view>
    <text class="profile-hero__nickname">{{ summary.nickname }}</text>
    <text class="profile-hero__signature">{{ summary.signature }}</text>
  </view>

  <view class="stats-card journal-card">
    <view class="washi-strip" />
    <view class="stats-card__header">
      <view class="stats-card__title">
        <line-icon name="heart" size="40rpx" />
        <text>我们一起吃过的饭</text>
      </view>
      <text class="stats-card__more">查看全部 →</text>
    </view>
    <view class="stats-row">
      <view v-for="stat in summary.stats" :key="stat.label" class="stats-item">
        <text class="stats-item__num">{{ stat.value }}</text>
        <text class="stats-item__label">{{ stat.label }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { ProfileSummary } from '../../types/profile'
import LineIcon from '../line-icon/index.vue'

defineProps<{
  summary: ProfileSummary
}>()
</script>

<style lang="scss">
.profile-hero {
  position: relative;
  padding: 48rpx 32rpx 40rpx;
  text-align: center;
}

.profile-hero__edit {
  position: absolute;
  top: 32rpx;
  right: 32rpx;
  width: 76rpx;
  height: 76rpx;
  border: 2rpx solid var(--border);
  border-radius: 50%;
  background: var(--card);
  color: var(--text-secondary);
  box-shadow: none;
  font-size: 28rpx;
}

.profile-hero__avatar-wrap {
  position: relative;
  display: inline-block;
  margin-bottom: 12rpx;
}

.profile-hero__avatar {
  width: 156rpx;
  height: 156rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--primary-bg);
  box-shadow: var(--card-shadow);
  color: var(--primary);
}

.profile-hero__level {
  position: absolute;
  right: -10rpx;
  bottom: 0;
  width: 52rpx;
  height: 52rpx;
  border: 3rpx solid #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--green);
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
}

.profile-hero__nickname {
  display: block;
  font-size: 40rpx;
  font-weight: 700;
  color: var(--text);
}

.profile-hero__signature {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: var(--text-secondary);
}

.stats-card {
  position: relative;
  z-index: 2;
  margin: -24rpx 32rpx 32rpx;
  padding: 28rpx;
}

.stats-card__header {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.stats-card__title {
  display: flex;
  align-items: center;
  gap: 10rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--text);
}

.stats-card__more {
  font-size: 22rpx;
  color: var(--text-secondary);
}

.stats-row {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 16rpx;
}

.stats-item {
  flex: 1;
  padding: 20rpx 8rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper-warm);
  text-align: center;
}

.stats-item__num {
  display: block;
  font-size: 40rpx;
  font-weight: 700;
  font-family: var(--font-num);
  color: var(--primary);
  line-height: 1.2;
}

.stats-item__label {
  display: block;
  margin-top: 6rpx;
  font-size: 20rpx;
  color: var(--text-secondary);
}

.stats-item:nth-child(2) .stats-item__num {
  color: var(--green);
}

.stats-item:nth-child(3) .stats-item__num {
  color: var(--text);
}
</style>
