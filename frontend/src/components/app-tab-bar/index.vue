<template>
  <view class="tab-bar">
    <button
      v-for="item in tabs"
      :key="item.key"
      class="tab-item"
      :class="{ 'tab-item--active': item.key === current }"
      @tap="navigate(item.route, item.key)"
    >
      <line-icon class="tab-item__icon" :name="item.icon" size="44rpx" />
      <text class="tab-item__label">{{ item.label }}</text>
    </button>
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { PRIMARY_TABS, type PrimaryTabKey } from '../../constants/navigation'
import LineIcon from '../line-icon/index.vue'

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
  padding: 10rpx 18rpx env(safe-area-inset-bottom);
  background:
    linear-gradient(180deg, rgba(255, 250, 250, 0.98), rgba(255, 253, 249, 0.98)),
    rgba(255, 253, 249, 0.98);
  border-top: 4rpx solid var(--border);
  box-shadow: 0 -10rpx 30rpx rgba(135, 80, 98, 0.08);
}

.tab-bar::before {
  content: '';
  position: absolute;
  top: -24rpx;
  left: 42rpx;
  width: 128rpx;
  height: 38rpx;
  border-top: 4rpx dashed rgba(223, 111, 145, 0.34);
  border-radius: 50%;
  box-shadow: 22rpx 8rpx 0 -8rpx rgba(247, 168, 189, 0.5);
  opacity: 0.7;
  pointer-events: none;
}

.tab-item {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
  min-width: 0;
  height: 96rpx;
  border: 3rpx solid transparent;
  border-radius: 18rpx 30rpx 30rpx 18rpx;
  color: var(--text-secondary);
  font-family: var(--font-body);
  transition: transform 0.15s ease, background 0.15s ease;
}

.tab-item--active {
  border-color: rgba(232, 168, 184, 0.75);
  background: rgba(255, 240, 244, 0.86);
  color: var(--primary);
  box-shadow: 4rpx 4rpx 0 rgba(223, 111, 145, 0.12);
  transform: translateY(-6rpx);
}

.tab-item__icon {
  position: relative;
  width: 48rpx;
  height: 48rpx;
  opacity: 0.72;
  transform: scale(0.94);
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.tab-item--active .tab-item__icon {
  opacity: 1;
  transform: scale(1.08);
}

.tab-item__label {
  font-size: 21rpx;
  font-weight: 700;
  font-family: var(--font-body);
  line-height: 1.2;
}
</style>
