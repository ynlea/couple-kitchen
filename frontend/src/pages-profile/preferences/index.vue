<template>
  <page-shell show-back back-title="偏好设置">
    <view class="pref-hub-page">
      <view class="pref-hub-heading journal-card">
        <view class="washi-strip" />
        <view class="pref-hub-heading__orb" />
        <view class="pref-hub-heading__icon">
          <line-icon name="settings" size="64rpx" />
        </view>
        <view class="pref-hub-heading__copy">
          <text class="pref-hub-heading__title">小家偏好簿</text>
          <text class="pref-hub-heading__desc">主题氛围、微信提醒与网页端账号统一整理在这里</text>
        </view>
      </view>

      <view class="pref-hub-menu">
        <button
          v-for="item in menuItems"
          :key="item.route"
          class="pref-menu-card journal-card"
          hover-class="pref-menu-card--pressed"
          @tap="navigateTo(item.route)"
        >
          <view class="washi-strip" />
          <view :class="['pref-menu-card__stamp', item.tone]">
            <line-icon :name="item.icon" size="48rpx" />
          </view>
          <view class="pref-menu-card__body">
            <text class="pref-menu-card__title">{{ item.title }}</text>
            <text class="pref-menu-card__desc">{{ item.desc }}</text>
          </view>
          <text :class="['pref-menu-card__status', { 'pref-menu-card__status--on': item.highlight }]">
            {{ item.status }}
          </text>
          <line-icon class="pref-menu-card__arrow" name="arrow-right" size="28rpx" />
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  PROFILE_BIND_EMAIL_ROUTE,
  PROFILE_REMINDERS_ROUTE,
  PROFILE_THEME_ROUTE
} from '../../constants/navigation'
import { queryKeys } from '../../constants/query-keys'
import type { NotificationPreferencesResponse } from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'

const authStore = useAuthStore()
const themeStore = useThemeStore()
const queryStore = useSessionQueryStore()

const boundEmail = computed(() => authStore.user?.email?.trim() || '')
const cachedReminderPref = computed(() =>
  queryStore.peek<NotificationPreferencesResponse>(queryKeys.notificationPreferences())
)

const reminderStatus = computed(() => {
  if (!cachedReminderPref.value) return '去配置'
  return cachedReminderPref.value.effectiveEnabled ? '已开启' : '未开启'
})

const menuItems = computed((): Array<{
  route: string
  icon: IconName
  tone: string
  title: string
  desc: string
  status: string
  highlight: boolean
}> => [
  {
    route: PROFILE_THEME_ROUTE,
    icon: 'theme-sun',
    tone: 'pref-menu-card__stamp--theme',
    title: '主题设置',
    desc: '切换手帐纸感与视觉色调',
    status: themeStore.currentThemeOption.label,
    highlight: true
  },
  {
    route: PROFILE_REMINDERS_ROUTE,
    icon: 'wechat-reminder-bell',
    tone: 'pref-menu-card__stamp--reminder',
    title: '提醒设置',
    desc: '纪念日、经期、补药与免打扰',
    status: reminderStatus.value,
    highlight: Boolean(cachedReminderPref.value?.effectiveEnabled)
  },
  {
    route: PROFILE_BIND_EMAIL_ROUTE,
    icon: 'email-bind',
    tone: 'pref-menu-card__stamp--security',
    title: boundEmail.value ? '邮箱账号' : '绑定邮箱',
    desc: boundEmail.value || '绑定后可登录网页端管理菜单',
    status: boundEmail.value ? '已绑定' : '未绑定',
    highlight: Boolean(boundEmail.value)
  }
])

function navigateTo (route: string) {
  triggerLightHaptic()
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
  padding: 16rpx 28rpx calc(52rpx + env(safe-area-inset-bottom));
}

.pref-hub-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 22rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.pref-hub-heading__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 190rpx;
  height: 190rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.pref-hub-heading__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 86rpx;
  height: 86rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
}

.pref-hub-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.pref-hub-heading__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.pref-hub-heading__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.pref-hub-menu {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.pref-menu-card {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 18rpx;
  margin: 0;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  text-align: left;
  line-height: 1.3;
  box-shadow: var(--card-shadow-sm);
}

.pref-menu-card::after {
  border: 0;
}

.pref-menu-card--pressed {
  transform: scale(0.99);
  background: var(--paper-warm);
}

.pref-menu-card__stamp {
  position: relative;
  z-index: 2;
  display: flex;
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  background: var(--primary-bg);
}

.pref-menu-card__stamp--reminder {
  background: var(--accent-bg);
}

.pref-menu-card__stamp--security {
  background: var(--paper-warm);
}

.pref-menu-card__body {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.pref-menu-card__title {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.pref-menu-card__desc {
  display: block;
  margin-top: 6rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pref-menu-card__status {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
}

.pref-menu-card__status--on {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.pref-menu-card__arrow {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  opacity: 0.55;
}
</style>
