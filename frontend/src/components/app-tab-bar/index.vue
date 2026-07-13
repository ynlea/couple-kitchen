<template>
  <view class="tab-bar">
    <!-- 底部胶带装饰 -->
    <view class="tab-bar__tape" />

    <button
      v-for="item in tabs"
      :key="item.key"
      class="tab-item"
      :class="{ 'tab-item--active': item.key === current }"
      @tap="navigate(item.route, item.key)"
    >
      <line-icon class="tab-item__icon" :name="item.icon" size="56rpx" />
      <text class="tab-item__label">{{ item.label }}</text>
    </button>
  </view>
</template>

<script setup lang="ts">
import { PRIMARY_TABS, type PrimaryTabKey } from '../../constants/navigation'
import { switchPrimaryTab, type PrimaryTabRoute } from '../../utils/navigation'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  current: PrimaryTabKey
}>()

const tabs = PRIMARY_TABS

function navigate (route: string, key: PrimaryTabKey) {
  if (key === props.current) return
  void switchPrimaryTab(route as PrimaryTabRoute)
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
  padding: 8rpx 18rpx env(safe-area-inset-bottom);
  background:
    linear-gradient(180deg, rgba(254, 250, 247, 0.98), rgba(254, 250, 247, 0.98));
  border-top: 2rpx solid var(--border);
  box-shadow: 0 -6rpx 24rpx rgba(135, 80, 98, 0.06);
}

.tab-bar__tape {
  position: absolute;
  top: -14rpx;
  left: 60rpx;
  right: 60rpx;
  height: 28rpx;
  border-radius: 3rpx;
  background: rgba(247, 168, 189, 0.22);
  transform: rotate(-0.3deg);
  pointer-events: none;
  z-index: 1;

  &::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 8rpx;
    right: 8rpx;
    height: 6rpx;
    background: inherit;
    border-radius: 0 0 2rpx 2rpx;
    opacity: 0.40;
  }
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
  height: 100rpx;
  border: 2rpx solid transparent;
  border-radius: 14rpx 24rpx 24rpx 14rpx;
  color: var(--text-secondary);
  font-family: var(--font-body);
  transition: transform 0.15s ease, background 0.15s ease;
}

.tab-item--active {
  border-color: rgba(224, 174, 187, 0.62);
  background: rgba(255, 240, 244, 0.72);
  color: var(--primary);
  box-shadow: 3rpx 3rpx 0 rgba(223, 111, 145, 0.10);
  transform: translateY(-4rpx);
}

.tab-item__icon {
  position: relative;
  width: 56rpx;
  height: 56rpx;
  opacity: 0.70;
  transform: scale(0.92);
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.tab-item--active .tab-item__icon {
  opacity: 1;
  transform: scale(1.04);
}

.tab-item__label {
  font-size: 21rpx;
  font-weight: 700;
  font-family: var(--font-body);
  line-height: 1.2;
}
</style>
