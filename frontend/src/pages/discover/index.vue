<template>
  <page-shell current-tab="discover" page-title="百宝箱">
    <view class="discover-page">
      <view v-if="isGuestMode" class="guest-banner">
        <text class="guest-banner__text">先逛逛这些小工具，登录后就能和另一半一起用</text>
        <button class="guest-banner__action" @tap="handleGuestLogin">去登录</button>
      </view>
      <view class="toolbox-list">
        <button
          v-for="tool in tools"
          :key="tool.key"
          :class="['tool-card', 'journal-card', { 'tool-card--disabled': tool.disabled }]"
          :disabled="tool.disabled"
          @tap="openTool(tool)"
        >
          <view class="washi-strip" />
          <view class="tool-card__icon">
            <line-icon :name="tool.icon" size="84rpx" />
          </view>
          <view class="tool-card__body">
            <text class="tool-card__title">{{ tool.title }}</text>
            <text class="tool-card__desc">{{ tool.description }}</text>
          </view>
          <line-icon v-if="!tool.disabled" class="tool-card__arrow" name="arrow-right" size="38rpx" />
          <text v-else class="tool-card__status">待上架</text>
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
import { TOOLBOX_TOOLS } from '../../constants/toolbox'
import type { ToolboxTool } from '../../constants/toolbox'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { requireLogin } from '../../utils/require-login'
import { syncCustomTabBar } from '../../utils/navigation'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const tools = TOOLBOX_TOOLS
const authStore = useAuthStore()
const isGuestMode = computed(() => !authStore.isAuthenticated)

useDidShow(() => {
  syncCustomTabBar('discover')
  void ensureMainPageAccess({ allowGuest: true })
})

function openTool (tool: ToolboxTool) {
  if (!tool.route || tool.disabled) return
  // 游客点工具:懒触发登录,登录后进入对应工具页
  if (!authStore.isAuthenticated) {
    void requireLogin(`使用「${tool.title}」`)
    return
  }
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: tool.route })
}

function handleGuestLogin () {
  void requireLogin('使用百宝箱')
}
</script>

<style lang="scss">
.discover-page {
  padding: 28rpx 0;
}

.guest-banner {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 0 32rpx 20rpx;
  padding: 18rpx 22rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: var(--radius);
  background: var(--card);
}

.guest-banner__text {
  flex: 1;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
  text-align: left;
}

.guest-banner__action {
  flex-shrink: 0;
  height: 56rpx;
  padding: 0 24rpx;
  line-height: 56rpx;
  border-radius: 999rpx;
  color: #fff;
  font-size: 24rpx;
  background: var(--primary);
}

.toolbox-list {
  padding: 0 32rpx;
}

.tool-card {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 20rpx;
  overflow: hidden;
  padding: 20rpx;
  color: var(--text);
  text-align: left;
}

.tool-card__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.tool-card__body {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
}

.tool-card__title,
.tool-card__desc {
  display: block;
}

.tool-card__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-card__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.tool-card__arrow {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  color: var(--gray);
}

.tool-card--disabled {
  opacity: 0.68;
}

.tool-card__status {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}
</style>
