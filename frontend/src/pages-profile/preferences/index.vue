<template>
  <page-shell show-back back-title="偏好设置">
    <view class="pref-hub-page">
      <view class="pref-hub-heading">
        <view class="pref-hub-heading__icon">
          <line-icon name="settings" size="92rpx" />
        </view>
        <view class="pref-hub-heading__copy">
          <text class="pref-hub-heading__eyebrow">PREFERENCES</text>
          <text class="pref-hub-heading__title">小家偏好簿</text>
          <text class="pref-hub-heading__desc">把主题、提醒和 Web 账号分开放好</text>
        </view>
        <line-icon class="pref-hub-heading__flower" name="deco-cluster" size="56rpx" />
      </view>

      <view class="pref-hub-menu">
        <button
          v-for="item in menuItems"
          :key="item.route"
          class="pref-menu-card journal-card"
          @tap="navigateTo(item.route)"
        >
          <view class="washi-strip" />
          <view :class="['pref-menu-card__stamp', item.tone]">
            <line-icon :name="item.icon" size="54rpx" />
          </view>
          <view class="pref-menu-card__body">
            <text class="pref-menu-card__title">{{ item.title }}</text>
            <text class="pref-menu-card__desc">{{ item.desc }}</text>
          </view>
          <line-icon class="pref-menu-card__arrow" name="arrow-right" size="38rpx" />
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Taro, { useDidShow } from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  PROFILE_BIND_EMAIL_ROUTE,
  PROFILE_REMINDERS_ROUTE,
  PROFILE_THEME_ROUTE
} from '../../constants/navigation'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const authStore = useAuthStore()
const boundEmail = computed(() => authStore.user?.email?.trim() || '')

const menuItems = computed((): Array<{
  route: string
  icon: IconName
  tone: string
  title: string
  desc: string
}> => [
  {
    route: PROFILE_THEME_ROUTE,
    icon: 'theme-sun',
    tone: 'pref-menu-card__stamp--theme',
    title: '主题设置',
    desc: '纸感与樱花视觉'
  },
  {
    route: PROFILE_REMINDERS_ROUTE,
    icon: 'wechat-reminder-bell',
    tone: 'pref-menu-card__stamp--reminder',
    title: '提醒设置',
    desc: '微信提醒与免打扰'
  },
  {
    route: PROFILE_BIND_EMAIL_ROUTE,
    icon: 'email-bind',
    tone: 'pref-menu-card__stamp--security',
    title: boundEmail.value ? '邮箱账号' : '绑定邮箱',
    desc: boundEmail.value ? boundEmail.value : 'Web 后台邮箱登录'
  }
])

function navigateTo (route: string) {
  Taro.navigateTo({ url: route })
}

useDidShow(() => {
  void (async () => {
    await ensureMainPageAccess()
    try {
      await authStore.bootstrap({ force: true })
    } catch {
      // keep local session
    }
  })()
})
</script>

<style lang="scss">
.pref-hub-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.pref-hub-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 10rpx 4rpx 28rpx;
}

.pref-hub-heading__icon {
  display: flex;
  width: 124rpx;
  height: 124rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 36rpx 14rpx 36rpx 14rpx;
  background: var(--primary-bg);
  color: var(--primary);
}

.pref-hub-heading__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.pref-hub-heading__eyebrow {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 0;
}

.pref-hub-heading__title {
  color: var(--text);
  font-size: 40rpx;
  font-weight: 800;
  line-height: 1.2;
}

.pref-hub-heading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.pref-hub-heading__flower {
  position: absolute;
  right: 10rpx;
  top: 6rpx;
  opacity: 0.6;
  pointer-events: none;
}

.pref-hub-menu {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.pref-menu-card {
  position: relative;
  display: flex;
  width: 100%;
  box-sizing: border-box;
  align-items: center;
  gap: 20rpx;
  margin: 0;
  padding: 28rpx 24rpx;
  overflow: hidden;
  border: 0;
  border-radius: 6rpx 26rpx 26rpx 6rpx;
  background: var(--card);
  color: var(--text);
  line-height: 1;
  text-align: left;
}

.pref-menu-card::after {
  border: 0;
}

.pref-menu-card__stamp {
  position: relative;
  z-index: 2;
  display: flex;
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 28rpx 10rpx 28rpx 10rpx;
  color: var(--primary);
}

.pref-menu-card__stamp--theme {
  background: var(--primary-bg);
}

.pref-menu-card__stamp--reminder {
  background: var(--primary-bg);
}

.pref-menu-card__stamp--security {
  background: var(--green-bg);
  color: var(--green);
}

.pref-menu-card__body {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.pref-menu-card__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
  line-height: 1.25;
}

.pref-menu-card__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.4;
}

.pref-menu-card__arrow {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  color: var(--text-secondary);
}
</style>
