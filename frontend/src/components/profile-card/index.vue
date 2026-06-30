<template>
  <view>
    <view class="profile-hero">
      <button class="profile-hero__edit">
        <line-icon name="edit" size="34rpx" />
      </button>
      <view class="profile-hero__avatar-wrap">
        <view class="profile-hero__avatar">👩‍🍳</view>
        <view class="profile-hero__level">{{ summary.level }}</view>
      </view>
      <text class="profile-hero__nickname">{{ summary.nickname }}</text>
      <text class="profile-hero__signature">{{ summary.signature }}</text>
    </view>

    <view class="stats-card">
      <view class="stats-card__header">
        <view class="stats-card__title">
          <line-icon name="heart" size="34rpx" />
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
  width: 72rpx;
  height: 72rpx;
  border: 3rpx solid var(--border);
  border-radius: 50%;
  background: var(--card);
  color: var(--text-secondary);
  box-shadow: var(--shadow);
  font-size: 28rpx;
}

.profile-hero__avatar-wrap {
  position: relative;
  display: inline-block;
  margin-bottom: 12rpx;
}

.profile-hero__avatar {
  width: 144rpx;
  height: 144rpx;
  border: 5rpx solid var(--border);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, var(--primary-light), var(--primary));
  box-shadow: 0 8rpx 24rpx rgba(200, 120, 160, 0.25);
  font-size: 72rpx;
}

.profile-hero__level {
  position: absolute;
  right: -8rpx;
  bottom: 0;
  width: 48rpx;
  height: 48rpx;
  border: 4rpx solid #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--green);
  color: #fff;
  font-size: 20rpx;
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
  background: var(--card);
}

.stats-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 12rpx 36rpx 36rpx 12rpx;
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.1);
  pointer-events: none;
}

.stats-card__header {
  position: relative;
  z-index: 1;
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
  z-index: 1;
  display: flex;
  gap: 16rpx;
}

.stats-item {
  flex: 1;
  padding: 20rpx 8rpx;
  border: 3rpx solid var(--border);
  border-radius: 8rpx 24rpx 24rpx 8rpx;
  background: var(--gray-bg);
  text-align: center;
}

.stats-item__num {
  display: block;
  font-size: 40rpx;
  font-weight: 800;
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
