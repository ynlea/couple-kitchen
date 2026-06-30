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
        <text class="menu-item__icon">{{ item.icon }}</text>
        <text class="menu-item__label">{{ item.label }}</text>
        <text v-if="item.badge" class="menu-item__badge">{{ item.badge }}</text>
        <text class="menu-item__arrow">›</text>
      </button>
    </view>

    <button class="profile-logout">⇠ 退出登录</button>

    <theme-sheet
      :open="isThemeSheetOpen"
      :current-theme="themeStore.currentTheme"
      @close="isThemeSheetOpen = false"
      @select="changeTheme"
    />
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { ref } from 'vue'
import ProfileCard from '../../components/profile-card/index.vue'
import ThemeSheet from '../../components/theme-sheet/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { KITCHEN_ROUTE } from '../../constants/navigation'
import type { ThemeName } from '../../constants/theme'
import { getProfileMenuGroups, getProfileSummary } from '../../services/profile'
import { useThemeStore } from '../../stores/theme'
import type { ProfileMenuItem } from '../../types/profile'

const themeStore = useThemeStore()
const summary = getProfileSummary()
const menuGroups = getProfileMenuGroups()
const isThemeSheetOpen = ref(false)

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
  overflow: hidden;
  margin: 0 32rpx 32rpx;
  border-radius: var(--radius);
  background: var(--card);
  box-shadow: var(--shadow-sm);
}

.menu-group__header {
  display: block;
  padding: 24rpx 32rpx 16rpx;
  border-bottom: 2rpx solid var(--border);
  font-size: 24rpx;
  font-weight: 600;
  color: var(--text-secondary);
}

.menu-item {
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
  width: 32rpx;
  text-align: center;
  font-size: 28rpx;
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
  font-size: 32rpx;
}

.profile-logout {
  width: 100%;
  padding: 16rpx 0 32rpx;
  color: var(--gray);
  font-size: 24rpx;
}
</style>
