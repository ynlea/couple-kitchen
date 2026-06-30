<template>
  <view v-if="open" class="theme-overlay" @tap="emit('close')">
    <view class="theme-sheet" @tap.stop>
      <view class="theme-sheet__header">
        <view class="theme-sheet__heading">
          <text class="theme-sheet__title">🎨 切换主题</text>
          <text class="theme-sheet__desc">选择你喜欢的视觉风格</text>
        </view>
        <button class="theme-sheet__close" @tap="emit('close')">
          <line-icon name="plus" size="32rpx" :stroke-width="2.4" />
        </button>
      </view>

      <scroll-view
        :scroll-y="true"
        :enable-flex="true"
        class="theme-sheet__body"
        :style="themeListStyle"
      >
        <view class="theme-sheet__list">
          <button
            v-for="option in options"
            :key="option.name"
            class="theme-opt"
            :class="{
              'theme-opt--active': option.name === currentTheme,
              'theme-opt--kawaii': option.name === 'kawaii'
            }"
            @tap="emit('select', option.name)"
          >
            <view class="theme-opt__preview" :class="`theme-opt__preview--${option.name}`">
              <text>{{ option.preview }}</text>
            </view>
            <view class="theme-opt__info">
              <text class="theme-opt__name">{{ option.label }}</text>
              <text class="theme-opt__text">{{ option.description }}</text>
            </view>
            <view class="theme-opt__check">
              <line-icon
                v-if="option.name === currentTheme"
                name="check"
                size="26rpx"
                :stroke-width="3"
              />
            </view>
          </button>

          <view class="theme-opt theme-opt--disabled">
            <view class="theme-opt__preview theme-opt__preview--coming">
              <text>🌲</text>
            </view>
            <view class="theme-opt__info">
              <text class="theme-opt__name">森林物语</text>
              <text class="theme-opt__text">即将推出</text>
            </view>
            <text class="theme-opt__coming">开发中</text>
          </view>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { THEME_OPTIONS, type ThemeName } from '../../constants/theme'
import LineIcon from '../line-icon/index.vue'

defineProps<{
  open: boolean
  currentTheme: ThemeName
}>()

const emit = defineEmits<{
  close: []
  select: [theme: ThemeName]
}>()

const options = THEME_OPTIONS
const themeListStyle = 'height: calc(70vh - 176rpx - env(safe-area-inset-bottom));'
</script>

<style lang="scss">
.theme-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.2);
}

.theme-sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 70vh;
  min-height: 0;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  overflow: hidden;
  background: var(--card);
  border: 5rpx solid var(--border);
  border-radius: 32rpx 32rpx 0 0;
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
  transform: rotate(45deg);
}

.theme-sheet__body {
  flex: 1;
  min-height: 0;
}

.theme-sheet__list {
  padding-bottom: 24rpx;
}

.theme-opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 24rpx;
  width: 100%;
  padding: 28rpx 24rpx;
  margin-bottom: 16rpx;
  border-radius: 24rpx;
  background: var(--surface);
  text-align: left;
}

.theme-opt::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 5rpx solid var(--border);
  border-radius: 24rpx;
  pointer-events: none;
}

.theme-opt--active::before {
  border-color: var(--primary);
  box-shadow: 0 0 0 2rpx var(--primary-light);
}

.theme-opt__preview {
  display: flex;
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.08);
  font-size: 40rpx;
}

.theme-opt__preview--default {
  background: linear-gradient(135deg, #fff8f0, #f5a36a);
}

.theme-opt__preview--sakura {
  background: linear-gradient(135deg, #fef0f4, #f5a3be);
}

.theme-opt__preview--kawaii {
  border: 4rpx dashed #f58ba0;
  background: linear-gradient(135deg, #fff0f3, #fbb0c0);
}

.theme-opt__preview--coming {
  background: var(--gray-bg);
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
  border: 4rpx solid var(--border);
  border-radius: 50%;
}

.theme-opt--active .theme-opt__check {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
}

.theme-opt--disabled {
  opacity: 0.45;
}

.theme-opt__coming {
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  background: var(--gray);
  color: #fff;
  font-size: 20rpx;
}
</style>
