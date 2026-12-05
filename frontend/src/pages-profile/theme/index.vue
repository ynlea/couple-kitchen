<template>
  <page-shell show-back back-title="主题设置">
    <view class="pref-theme-page">
      <view class="pref-sub-heading journal-card">
        <view class="washi-strip" />
        <view class="pref-sub-heading__orb" />
        <view class="pref-sub-heading__icon">
          <line-icon name="theme-sun" size="64rpx" />
        </view>
        <view class="pref-sub-heading__copy">
          <text class="pref-sub-heading__title">小家的样子</text>
          <text class="pref-sub-heading__desc">精选 {{ themeOptions.length }} 套手帐色调，柔和耐看、切换即生效</text>
        </view>
        <line-icon class="pref-sub-heading__petal" name="deco-petal" size="42rpx" />
      </view>

      <view class="theme-paper journal-card">
        <view class="washi-strip" />
        <line-icon class="theme-paper__branch" name="deco-branch" size="128rpx" />
        <view class="theme-paper__header">
          <view class="theme-paper__header-copy">
            <text class="theme-paper__caption">当前使用</text>
            <text class="theme-paper__title">{{ themeStore.currentThemeOption.label }}</text>
          </view>
          <text class="theme-paper__count">共 {{ themeOptions.length }} 套</text>
        </view>
        <view class="theme-option-list">
          <view
            v-for="option in themeOptions"
            :key="option.name"
            :class="[
              'theme-card',
              option.className,
              {
                'theme-card--active': option.name === themeStore.currentTheme,
                'theme-card--preparing': option.name === themeStore.preparingTheme
              }
            ]"
            role="button"
            :aria-disabled="option.name === themeStore.preparingTheme"
            @tap="selectTheme(option.name)"
          >
            <view class="theme-card__ribbon" />
            <view class="theme-card__orb" />

            <view class="theme-card__top">
              <view class="theme-card__icon-box">
                <line-icon
                  class="theme-card__preview-icon"
                  :name="option.previewIcon"
                  :theme="option.name"
                  size="64rpx"
                />
              </view>
              <view class="theme-card__body">
                <view class="theme-card__head">
                  <text class="theme-card__name">{{ option.label }}</text>
                  <text
                    v-if="option.name === themeStore.preparingTheme"
                    class="theme-card__badge theme-card__badge--preparing"
                  >
                    准备中 {{ themeStore.preparationProgress }}%
                  </text>
                  <text
                    v-else-if="option.name === themeStore.currentTheme"
                    class="theme-card__badge theme-card__badge--active"
                  >
                    使用中
                  </text>
                  <text v-else class="theme-card__badge">点此切换</text>
                </view>
                <text class="theme-card__desc">{{ option.description }}</text>
              </view>
              <view class="theme-card__check">
                <line-icon name="check-done" :theme="option.name" size="30rpx" />
              </view>
            </view>

            <view class="theme-card__sample">
              <view class="theme-card__swatches">
                <view class="theme-card__dot theme-card__dot--paper" />
                <view class="theme-card__dot theme-card__dot--primary" />
                <view class="theme-card__dot theme-card__dot--accent" />
                <view class="theme-card__dot theme-card__dot--danger" />
              </view>
              <view class="theme-card__chips">
                <text class="theme-card__chip theme-card__chip--accent">辅助点缀</text>
                <text class="theme-card__chip theme-card__chip--danger">提醒</text>
                <text class="theme-card__chip theme-card__chip--cta">主按钮</text>
              </view>
            </view>

            <text
              v-if="option.name === themeStore.preferredTheme && themeStore.preparationError"
              class="theme-card__error"
            >
              准备失败，点击卡片重试
            </text>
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
  gap: 18rpx;
  margin-bottom: 20rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.pref-sub-heading__orb {
  position: absolute;
  top: -52rpx;
  right: -30rpx;
  width: 176rpx;
  height: 176rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.pref-sub-heading__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
  color: var(--primary);
}

.pref-sub-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.pref-sub-heading__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.25;
}

.pref-sub-heading__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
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
  padding: 28rpx 24rpx 26rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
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

.theme-paper__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16rpx;
}

.theme-paper__header-copy {
  min-width: 0;
}

.theme-paper__count {
  flex-shrink: 0;
  padding: 5rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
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
  font-weight: 700;
}

.theme-option-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 24rpx;
}

.theme-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 24rpx 22rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-card);
  background: linear-gradient(155deg, var(--primary-bg) 0%, var(--card) 62%, var(--paper-warm) 100%);
  color: var(--text);
  box-shadow: var(--card-shadow-sm);
  transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
}

.theme-card--active {
  border: 2rpx solid var(--primary);
  background: linear-gradient(155deg, var(--card) 0%, var(--primary-bg) 68%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.theme-card--preparing {
  cursor: wait;
}

.theme-card__ribbon {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 8rpx;
  background: var(--washi-strip);
  pointer-events: none;
}

.theme-card__orb {
  position: absolute;
  top: -46rpx;
  right: -34rpx;
  width: 156rpx;
  height: 156rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.theme-card__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.theme-card__icon-box {
  display: flex;
  width: 88rpx;
  height: 88rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.theme-card__preview-icon {
  flex-shrink: 0;
}

.theme-card__body {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.theme-card__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.theme-card__name {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.25;
}

.theme-card__badge {
  padding: 4rpx 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1.3;
}

.theme-card__badge--active {
  border-color: var(--border);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.theme-card__badge--preparing {
  border-color: var(--border);
  background: var(--primary-bg);
  color: var(--primary);
}

.theme-card__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.theme-card__check {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border);
  border-radius: 50%;
  background: var(--card);
  color: var(--primary);
  opacity: 0;
  transform: scale(0.9);
  transition: opacity 160ms ease, transform 160ms ease;
}

.theme-card--active .theme-card__check {
  opacity: 1;
  transform: scale(1);
}

.theme-card__sample {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--bg);
}

.theme-card__swatches {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.theme-card__dot {
  width: 18rpx;
  height: 18rpx;
  border-radius: 50%;
}

.theme-card__dot--paper {
  background: var(--bg);
  border: 1rpx solid var(--border-strong);
}

.theme-card__dot--primary {
  background: var(--primary);
}

.theme-card__dot--accent {
  background: var(--accent);
}

.theme-card__dot--danger {
  background: var(--danger);
}

.theme-card__chips {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.theme-card__chip {
  padding: 5rpx 12rpx;
  border-radius: var(--radius-pill);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1.25;
}

.theme-card__chip--accent {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.theme-card__chip--danger {
  background: var(--danger-bg);
  color: var(--danger);
}

.theme-card__chip--cta {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
}

.theme-card__error {
  position: relative;
  z-index: 2;
  display: block;
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 600;
}
</style>
