<template>
  <page-shell current-tab="discover" page-title="百宝箱">
    <view class="discover-page">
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
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { TOOLBOX_TOOLS } from '../../constants/toolbox'
import type { ToolboxTool } from '../../constants/toolbox'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { syncCustomTabBar } from '../../utils/navigation'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const tools = TOOLBOX_TOOLS

useDidShow(() => {
  syncCustomTabBar('discover')
  void ensureMainPageAccess()
  void prefetchSubscriptionGrants()
})

function openTool (tool: ToolboxTool) {
  if (!tool.route || tool.disabled) return
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: tool.route })
}
</script>

<style lang="scss">
.discover-page {
  padding: 28rpx 0;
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
