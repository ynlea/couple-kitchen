<template>
  <page-shell show-back back-title="主题设置">
    <view class="pref-theme-page">
      <view class="pref-sub-heading">
        <view class="pref-sub-heading__icon">
          <line-icon name="theme-sun" size="86rpx" />
        </view>
        <view class="pref-sub-heading__copy">
          <text class="pref-sub-heading__title">小家的样子</text>
          <text class="pref-sub-heading__desc">保留暖纸底纹与柔和手帐层次</text>
        </view>
        <line-icon class="pref-sub-heading__petal" name="deco-petal" size="46rpx" />
      </view>

      <view class="theme-paper journal-card">
        <view class="washi-strip" />
        <line-icon class="theme-paper__branch" name="deco-branch" size="128rpx" />
        <view class="theme-paper__header">
          <text class="theme-paper__caption">当前主题</text>
          <text class="theme-paper__title">{{ themeStore.currentThemeOption.label }}</text>
        </view>
        <view class="theme-option-list">
          <view
            v-for="option in themeOptions"
            :key="option.name"
            :class="[
              'theme-option',
              option.className,
              {
                'theme-option--active': option.name === themeStore.currentTheme,
                'theme-option--preparing': option.name === themeStore.preparingTheme
              }
            ]"
            role="button"
            :aria-disabled="option.name === themeStore.preparingTheme"
            @tap="selectTheme(option.name)"
          >
            <line-icon
              class="theme-option__preview"
              :name="option.previewIcon"
              :theme="option.name"
              size="96rpx"
            />
            <view class="theme-option__body">
              <view class="theme-option__head">
                <text class="theme-option__name">{{ option.label }}</text>
                <view class="theme-option__swatches">
                  <view class="theme-option__dot theme-option__dot--paper" />
                  <view class="theme-option__dot theme-option__dot--primary" />
                  <view class="theme-option__dot theme-option__dot--accent" />
                </view>
              </view>
              <text class="theme-option__desc">{{ option.description }}</text>
              <text v-if="option.name === themeStore.preparingTheme" class="theme-option__status">
                正在准备主题 {{ themeStore.preparationProgress }}%
              </text>
              <text
                v-else-if="option.name === themeStore.preferredTheme && themeStore.preparationError"
                class="theme-option__status theme-option__status--error"
              >
                准备失败，点击重试
              </text>
            </view>
            <view class="theme-option__check">
              <line-icon name="check-done" :theme="option.name" size="34rpx" />
            </view>
          </view>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { THEME_OPTIONS, type ThemeName } from '../../constants/theme'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'

const themeStore = useThemeStore()
const themeOptions = THEME_OPTIONS

async function selectTheme (theme: ThemeName) {
  if (themeStore.preparingTheme === theme) return
  triggerLightHaptic()
  try {
    await themeStore.setTheme(theme)
    Taro.showToast({ title: '主题已保存', icon: 'success' })
  } catch {
    Taro.showToast({ title: '主题准备失败，请重试', icon: 'none' })
  }
}

void ensureMainPageAccess()
</script>

<style lang="scss">
.pref-theme-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.pref-sub-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 10rpx 4rpx 28rpx;
}

.pref-sub-heading__icon {
  display: flex;
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 26rpx;
  background: var(--primary-bg);
  color: var(--primary);
}

.pref-sub-heading__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.pref-sub-heading__title {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 600;
  line-height: 1.25;
}

.pref-sub-heading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.pref-sub-heading__petal {
  position: absolute;
  right: 12rpx;
  top: 10rpx;
  opacity: 0.58;
  pointer-events: none;
}

.theme-paper {
  position: relative;
  box-sizing: border-box;
  padding: 34rpx 28rpx 30rpx;
  overflow: hidden;
}

.theme-paper__branch {
  position: absolute;
  right: -18rpx;
  top: 12rpx;
  z-index: 1;
  opacity: 0.16;
  pointer-events: none;
}

.theme-paper__header,
.theme-option-list {
  position: relative;
  z-index: 2;
}

.theme-option--preparing {
  cursor: wait;
}

.theme-option__status {
  display: block;
  margin-top: 8rpx;
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
}

.theme-option__status--error {
  color: var(--danger);
}

.theme-paper__caption {
  display: block;
  color: var(--primary);
  font-size: 21rpx;
  font-weight: 600;
}

.theme-paper__title {
  display: block;
  margin-top: 6rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.theme-option-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-top: 22rpx;
}

.theme-option {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--primary-bg);
  color: var(--text);
  transition: border-color 140ms ease, box-shadow 140ms ease, background-color 140ms ease;
}

.theme-option--active {
  border: 2rpx solid var(--primary);
  background: var(--card);
  box-shadow: var(--card-shadow);
}

.theme-option__preview {
  width: 82rpx;
  height: 82rpx;
  flex-shrink: 0;
}

.theme-option__body {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.theme-option__head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.theme-option__name {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 600;
}

.theme-option__swatches {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
}

.theme-option__dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}

.theme-option__dot--paper {
  background: var(--bg);
  border: 1rpx solid var(--border);
}

.theme-option__dot--primary {
  background: var(--primary);
}

.theme-option__dot--accent {
  background: var(--accent);
}

.theme-option__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.theme-option__check {
  display: flex;
  width: 50rpx;
  height: 50rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  opacity: 0;
}

.theme-option--active .theme-option__check {
  opacity: 1;
}
</style>
