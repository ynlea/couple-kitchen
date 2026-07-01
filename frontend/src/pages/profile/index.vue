<template>
  <page-shell current-tab="profile">
    <profile-card :summary="summary" />

    <view class="taste-tags-wrap">
      <text class="taste-tags-wrap__label">我的口味</text>
      <view class="taste-tags">
        <text v-for="tag in summary.tasteTags" :key="tag.id" class="taste-tag">
          {{ tag.icon }} {{ tag.label }}
        </text>
      </view>
    </view>

    <view
      v-for="group in menuGroups"
      :key="group.id"
      class="menu-group"
    >
      <text class="menu-group__header">{{ group.title }}</text>
      <button
        v-for="item in group.items"
        :key="item.id"
        class="menu-item"
        :class="{ 'menu-item--highlight': item.highlight }"
        @tap="handleAction(item.action)"
      >
        <line-icon class="menu-item__icon" :name="item.icon" size="40rpx" />
        <text class="menu-item__label">{{ item.label }}</text>
        <text v-if="item.badge" class="menu-item__badge">{{ item.badge }}</text>
        <line-icon class="menu-item__arrow" name="arrow-right" size="32rpx" :stroke-width="2.5" />
      </button>
    </view>

    <button class="profile-logout" @tap="handleLogout">
      <line-icon name="logout" size="32rpx" :stroke-width="2" />
      <text>退出登录</text>
    </button>

    <theme-sheet
      :open="isThemeSheetOpen"
      :current-theme="themeStore.currentTheme"
      @close="isThemeSheetOpen = false"
      @select="changeTheme"
    />
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import ProfileCard from '../../components/profile-card/index.vue'
import ThemeSheet from '../../components/theme-sheet/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { KITCHEN_ROUTE, LOGIN_ROUTE } from '../../constants/navigation'
import type { ThemeName } from '../../constants/theme'
import { getProfileMenuGroups, getProfileSummary } from '../../services/profile'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import type { ProfileMenuItem } from '../../types/profile'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const authStore = useAuthStore()
const themeStore = useThemeStore()
const summary = getProfileSummary()
const menuGroups = getProfileMenuGroups()
const isThemeSheetOpen = ref(false)

useDidShow(() => {
  void ensureMainPageAccess()
})

function handleAction (action: ProfileMenuItem['action']) {
  if (action === 'theme') {
    isThemeSheetOpen.value = true
    return
  }

  if (action === 'kitchen') {
    Taro.navigateTo({ url: KITCHEN_ROUTE })
  }
}

function changeTheme (theme: ThemeName) {
  themeStore.setTheme(theme)
  isThemeSheetOpen.value = false
}

function handleLogout () {
  authStore.logout()
  Taro.redirectTo({ url: LOGIN_ROUTE })
}
</script>

<style lang="scss">
.taste-tags-wrap {
  padding: 0 32rpx;
  margin-bottom: 32rpx;
}

.taste-tags-wrap__label {
  display: block;
  margin-bottom: 20rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--text);
}

.taste-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.taste-tag {
  padding: 12rpx 20rpx;
  border: 3rpx solid var(--border);
  border-radius: 8rpx 28rpx 28rpx 8rpx;
  background: var(--green-bg);
  font-size: 24rpx;
  color: var(--text);
}

.menu-group {
  position: relative;
  overflow: hidden;
  margin: 0 32rpx 32rpx;
  background: var(--card);
}

.menu-group::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 12rpx 36rpx 36rpx 12rpx;
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.08);
  pointer-events: none;
}

.menu-group__header {
  position: relative;
  z-index: 1;
  display: block;
  padding: 24rpx 32rpx 16rpx;
  border-bottom: 2rpx solid var(--border);
  font-size: 24rpx;
  font-weight: 600;
  color: var(--text-secondary);
}

.menu-item {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 20rpx;
  width: 100%;
  padding: 28rpx 32rpx;
  border-bottom: 2rpx solid var(--border);
  text-align: left;
  color: var(--text);
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-item--highlight {
  color: var(--primary);
  font-weight: 600;
}

.menu-item__icon,
.menu-item__arrow {
  flex-shrink: 0;
}

.menu-item__icon {
  width: 40rpx;
  color: currentColor;
}

.menu-item__label {
  flex: 1;
  font-size: 28rpx;
}

.menu-item__badge {
  padding: 2rpx 14rpx;
  border-radius: 20rpx;
  background: var(--primary);
  color: #fff;
  font-size: 20rpx;
  font-weight: 600;
}

.menu-item__arrow {
  color: var(--gray);
}

.profile-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  width: 100%;
  padding: 16rpx 0 32rpx;
  color: var(--gray);
  font-size: 24rpx;
}
</style>
