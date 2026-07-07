<template>
  <view v-if="open" class="theme-overlay" @tap="emit('close')">
    <view class="theme-sheet journal-card" @tap.stop>
      <view class="washi-strip" />
      <view class="theme-sheet__head">
        <view class="theme-sheet__heading">
          <text class="theme-sheet__title">偏好设置</text>
          <text class="theme-sheet__desc">当前使用手绘樱花主题</text>
        </view>
        <button class="theme-sheet__close" @tap="emit('close')">
          <line-icon name="close" size="36rpx" />
        </button>
      </view>

      <view class="theme-opt theme-opt--active">
        <image class="theme-opt__preview" :src="sakuraPreview" mode="aspectFit" />
        <view class="theme-opt__info">
          <text class="theme-opt__name">{{ activeOption.label }}</text>
          <text class="theme-opt__text">{{ activeOption.description }}</text>
        </view>
        <view class="theme-opt__check">
          <line-icon name="check" size="30rpx" />
        </view>
      </view>

      <view class="theme-note">
        <line-icon name="heart" size="40rpx" />
        <text>图标、卡片和底部导航已统一为手绘樱花风格。</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { DEFAULT_THEME, THEME_OPTIONS, type ThemeName } from '../../constants/theme'
import LineIcon from '../line-icon/index.vue'

const sakuraPreview = '/assets/theme/sakura/icons/sakura-cluster.png'

defineProps<{
  open: boolean
  currentTheme: ThemeName
}>()

const emit = defineEmits<{
  close: []
  select: [theme: ThemeName]
}>()

const activeOption = THEME_OPTIONS.find(option => option.name === DEFAULT_THEME) ?? THEME_OPTIONS[0]
</script>

<style lang="scss">
.theme-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(74, 46, 58, 0.20);
}

.theme-sheet {
  width: 100%;
  padding: 40rpx 32rpx calc(40rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
}

.theme-sheet__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24rpx;
  margin-bottom: 24rpx;
}

.theme-sheet__heading {
  flex: 1;
  min-width: 0;
}

.theme-sheet__title {
  display: block;
  color: var(--text);
  font-size: 36rpx;
  font-weight: 700;
}

.theme-sheet__desc {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.theme-sheet__close {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.theme-opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  width: 100%;
  padding: 28rpx 24rpx;
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background: var(--paper-warm);
  text-align: left;
}

.theme-opt::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  pointer-events: none;
}

.theme-opt--active::before {
  border-color: var(--primary);
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.theme-opt__preview {
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  border-radius: 24rpx;
  background: var(--primary-bg);
}

.theme-opt__info {
  flex: 1;
  min-width: 0;
}

.theme-opt__name {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.theme-opt__text {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.theme-opt__check {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
}

.theme-note {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border: 2rpx dashed var(--border);
  border-radius: 14rpx 28rpx 28rpx 14rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}
</style>
