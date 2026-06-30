<template>
  <view class="tab-bar">
    <button
      v-for="item in tabs"
      :key="item.key"
      class="tab-item"
      :class="{ 'tab-item--active': item.key === current }"
      @tap="navigate(item.route, item.key)"
    >
      <text class="tab-item__icon">{{ item.icon }}</text>
      <text class="tab-item__label">{{ item.label }}</text>
    </button>
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { PRIMARY_TABS, type PrimaryTabKey } from '../../constants/navigation'

const props = defineProps<{
  current: PrimaryTabKey
}>()

const tabs = PRIMARY_TABS

function navigate (route: string, key: PrimaryTabKey) {
  if (key === props.current) return
  Taro.redirectTo({ url: route })
}
</script>

<style lang="scss">
.tab-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 90;
  display: flex;
  height: calc(var(--tab-height) + env(safe-area-inset-bottom));
  padding: 0 16rpx env(safe-area-inset-bottom);
  background: var(--surface);
  border-top: 2rpx solid var(--border);
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  color: var(--text-secondary);
}

.tab-item--active {
  color: var(--primary);
}

.tab-item__icon {
  font-size: 36rpx;
  line-height: 1;
}

.tab-item__label {
  font-size: 20rpx;
  font-family: var(--font-body);
  line-height: 1;
}
</style>
