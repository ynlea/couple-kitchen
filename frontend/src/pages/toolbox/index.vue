<template>
  <page-shell>
    <view class="toolbox-page">
      <view class="toolbox-hero journal-card">
        <view class="washi-strip" />
        <view class="toolbox-hero__icon">
          <line-icon name="toolbox" size="86rpx" />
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
          <line-icon :name="tool.icon" size="64rpx" />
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
import type { IconName } from '../../constants/icons'
import { MEDICINE_CALCULATOR_ROUTE } from '../../constants/navigation'

interface ToolboxTool {
  key: string
  title: string
  description: string
  icon: IconName
  route?: string
  disabled?: boolean
}

const tools: ToolboxTool[] = [
  {
    key: 'medicine-calculator',
    title: '用药计算器',
    description: '估算剩余药量、还能用几天，以及需要补几盒。',
    icon: 'medicine-calculator',
    route: MEDICINE_CALCULATOR_ROUTE
  },
  {
    key: 'period-tracker',
    title: '经期记录器',
    description: '之后可以记录周期、提醒和小结。',
    icon: 'period-tracker',
    disabled: true
  },
  {
    key: 'more-tools',
    title: '其他小工具',
    description: '以后把临时想到的小工具也放在这里。',
    icon: 'more-tools',
    disabled: true
  }
]

function openTool (tool: ToolboxTool) {
  if (!tool.route || tool.disabled) return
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
  border: 2rpx solid var(--border);
  background: var(--paper-warm);
  color: var(--primary);
}

.toolbox-hero__icon {
  width: 128rpx;
  height: 128rpx;
  border-radius: 28rpx 42rpx 42rpx 28rpx;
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
  font-size: 40rpx;
  font-weight: 800;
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
  gap: 22rpx;
  margin-top: 28rpx;
  padding: 30rpx 30rpx;
  color: var(--text);
  text-align: left;
}

.tool-card__icon {
  width: 92rpx;
  height: 92rpx;
  border-radius: 24rpx 34rpx 34rpx 24rpx;
}

.tool-card__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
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
