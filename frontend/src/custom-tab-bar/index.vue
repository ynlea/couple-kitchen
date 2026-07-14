<template>
  <view :class="['custom-tab-shell', themeClass]">
    <view class="tab-bar">
      <view class="tab-bar__tape" />
      <button
        v-for="item in tabs"
        :key="item.key"
        class="tab-item"
        :class="{ 'tab-item--active': item.key === current }"
        :aria-label="item.label"
        @tap="navigate(item)"
      >
        <line-icon class="tab-item__icon" :name="item.icon" size="56rpx" />
        <text class="tab-item__label">{{ item.label }}</text>
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, onMounted, ref } from 'vue'
import LineIcon from '../components/line-icon/index.vue'
import { PRIMARY_TABS, type NavigationItem, type PrimaryTabKey } from '../constants/navigation'
import { useThemeStore } from '../stores/theme'
import { switchPrimaryTab, type PrimaryTabRoute } from '../utils/navigation'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../utils/subscription-topup'

const tabs = PRIMARY_TABS
const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
const current = ref<PrimaryTabKey>(getCurrentTab())

onMounted(() => {
  syncCurrentTab()
  void prefetchSubscriptionGrants()
})

async function navigate (item: NavigationItem) {
  const actual = getCurrentTab()
  if (item.key === actual) {
    current.value = actual
    return
  }

  // Must run inside the tap gesture before awaiting navigation network/work.
  topUpSubscriptionsOnUserGesture()

  const previous = actual
  current.value = item.key
  try {
    await switchPrimaryTab(item.route as PrimaryTabRoute)
  } catch {
    current.value = previous
  }
}

function syncCurrentTab () {
  current.value = getCurrentTab()
}

function getCurrentTab (): PrimaryTabKey {
  const pages = Taro.getCurrentPages()
  const route = pages[pages.length - 1]?.route ?? ''
  const normalizedRoute = route.replace(/^\/+/, '').split(/[?#]/, 1)[0]
  return tabs.find(item => item.route.replace(/^\/+/, '') === normalizedRoute)?.key ?? 'menu'
}
</script>

<style lang="scss">
.custom-tab-shell {
  height: calc(var(--tab-height) + env(safe-area-inset-bottom));
  color: var(--text-secondary);
}

.tab-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 90;
  display: flex;
  height: calc(var(--tab-height) + env(safe-area-inset-bottom));
  padding: 8rpx 18rpx env(safe-area-inset-bottom);
  background: rgba(254, 250, 247, 0.98);
  border-top: 2rpx solid var(--border);
  box-shadow: 0 -6rpx 24rpx rgba(135, 80, 98, 0.06);
}

.tab-bar__tape {
  position: absolute;
  top: 0;
  right: 60rpx;
  left: 60rpx;
  z-index: 1;
  height: 18rpx;
  border-radius: 3rpx;
  background: rgba(247, 168, 189, 0.22);
  pointer-events: none;
  transform: translateY(-8rpx) rotate(-0.3deg);
}

.tab-item {
  position: relative;
  display: flex;
  min-width: 0;
  height: 100rpx;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2rpx;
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
  font-family: var(--font-body);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
}
</style>
