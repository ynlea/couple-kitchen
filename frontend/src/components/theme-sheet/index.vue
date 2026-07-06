<template>
  <view v-if="open" class="theme-overlay" @tap="emit('close')">
    <view class="theme-sheet" @tap.stop>
      <view class="theme-sheet__header">
        <view class="theme-sheet__heading">
          <text class="theme-sheet__title">偏好设置</text>
          <text class="theme-sheet__desc">当前使用手绘樱花主题</text>
        </view>
        <button class="theme-sheet__close" @tap="emit('close')">
          <line-icon name="close" size="30rpx" :stroke-width="2.4" />
        </button>
      </view>

      <view class="theme-sheet__body">
        <view class="theme-opt theme-opt--active">
          <image class="theme-opt__preview" :src="sakuraPreview" mode="aspectFit" />
          <view class="theme-opt__info">
            <text class="theme-opt__name">{{ activeOption.label }}</text>
            <text class="theme-opt__text">{{ activeOption.description }}</text>
          </view>
          <view class="theme-opt__check">
            <line-icon name="check" size="26rpx" :stroke-width="3" />
          </view>
        </view>

        <view class="theme-note">
          <line-icon name="heart" size="34rpx" />
          <text>图标、卡片和底部导航已统一为手绘樱花风格。</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import sakuraPreview from '../../assets/theme/sakura/icons/sakura-cluster.png'
import { DEFAULT_THEME, THEME_OPTIONS, type ThemeName } from '../../constants/theme'
import LineIcon from '../line-icon/index.vue'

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
  background: rgba(74, 46, 58, 0.22);
}

.theme-sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 420rpx;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.5), transparent 56%),
    var(--card);
  border: 4rpx solid var(--border);
  border-radius: 30rpx 30rpx 0 0;
  box-shadow: var(--shadow-lg);
}

.theme-sheet__header {
  display: flex;
  flex-shrink: 0;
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

.theme-sheet__body {
  flex: 1;
  min-height: 0;
}

.theme-opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  width: 100%;
  padding: 28rpx 24rpx;
  border-radius: 16rpx 36rpx 36rpx 16rpx;
  background: var(--surface);
  text-align: left;
}

.theme-opt::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 16rpx 36rpx 36rpx 16rpx;
  pointer-events: none;
}

.theme-opt--active::before {
  border-color: var(--primary);
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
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
  width: 48rpx;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 4rpx solid var(--primary);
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
  border: 3rpx dashed var(--border);
  border-radius: 18rpx 32rpx 32rpx 18rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}
</style>
