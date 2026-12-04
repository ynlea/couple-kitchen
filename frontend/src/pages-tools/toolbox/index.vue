<template>
  <page-shell show-back :back-fallback-url="DISCOVER_ROUTE">
    <view class="toolbox-page">
      <view class="toolbox-hero journal-card">
        <view class="washi-strip" />
        <view class="toolbox-hero__icon">
          <line-icon name="toolbox" size="116rpx" />
        </view>
        <view class="toolbox-hero__body">
          <text class="toolbox-hero__title">百宝箱</text>
          <text class="toolbox-hero__desc">把日常会用到的小工具收在这里。</text>
        </view>
      </view>

      <button
        v-for="tool in tools"
        :key="tool.key"
        :class="['tool-card', 'journal-card', { 'tool-card--disabled': tool.disabled }]"
        :disabled="tool.disabled"
        @tap="openTool(tool)"
      >
        <view class="washi-strip" />
        <view class="tool-card__icon">
          <line-icon :name="tool.icon" size="88rpx" />
        </view>
        <view class="tool-card__body">
          <text class="tool-card__title">{{ tool.title }}</text>
          <text class="tool-card__desc">{{ tool.description }}</text>
        </view>
        <line-icon v-if="!tool.disabled" class="tool-card__arrow" name="arrow-right" size="38rpx" />
        <text v-else class="tool-card__status">待上架</text>
      </button>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import { TOOLBOX_TOOLS } from '../../constants/toolbox'
import type { ToolboxTool } from '../../constants/toolbox'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const tools = TOOLBOX_TOOLS

function openTool (tool: ToolboxTool) {
  if (!tool.route || tool.disabled) return
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: tool.route })
}
</script>

<style lang="scss">
.toolbox-page {
  padding: 34rpx 32rpx 56rpx;
}

.toolbox-hero,
.tool-card {
  position: relative;
  overflow: hidden;
}

.toolbox-hero {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 34rpx 32rpx;
}

.toolbox-hero__icon,
.tool-card__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.toolbox-hero__icon {
  width: 134rpx;
  height: 134rpx;
}

.toolbox-hero__body,
.tool-card__body {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.toolbox-hero__title,
.toolbox-hero__desc,
.tool-card__title,
.tool-card__desc {
  display: block;
}

.toolbox-hero__title {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 600;
}

.toolbox-hero__desc,
.tool-card__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.tool-card {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 20rpx;
  margin-top: 20rpx;
  padding: 24rpx;
  color: var(--text);
  text-align: left;
}

.tool-card__icon {
  width: 86rpx;
  height: 86rpx;
  border-radius: 22rpx;
  background: var(--paper-warm);
}

.tool-card__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
}

.tool-card__arrow {
  flex-shrink: 0;
  color: var(--gray);
}

.tool-card--disabled {
  opacity: 0.68;
}

.tool-card__status {
  flex-shrink: 0;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 700;
}
</style>
