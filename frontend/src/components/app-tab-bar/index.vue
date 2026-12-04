<template>
  <view class="tab-bar">
    <button
      v-for="item in tabs"
      :key="item.key"
      class="tab-item"
      :class="{ 'tab-item--active': item.key === current }"
      @tap="navigate(item.route, item.key)"
    >
      <view class="tab-item__halo">
        <line-icon class="tab-item__icon" :name="item.icon" size="50rpx" />
      </view>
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
  background: var(--surface);
  border-top: 2rpx solid var(--border-soft);
  box-shadow: 0 -4rpx 20rpx var(--ink-shadow);
}

.tab-item {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  min-width: 0;
  height: 100rpx;
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  font-family: var(--font-body);
}

.tab-item::after {
  border: 0;
}

.tab-item__halo {
  display: flex;
  width: 84rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  background: transparent;
  transition: background 0.18s ease, transform 0.18s ease;
}

.tab-item--active {
  color: var(--primary);
}

.tab-item--active .tab-item__halo {
  background: var(--tab-halo);
}

.tab-item__icon {
  position: relative;
  width: 50rpx;
  height: 50rpx;
  opacity: 0.68;
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.tab-item--active .tab-item__icon {
  opacity: 1;
  transform: scale(1.04);
}

.tab-item__label {
  font-size: 20rpx;
  font-weight: 600;
  font-family: var(--font-body);
  line-height: 1.2;
}
</style>
