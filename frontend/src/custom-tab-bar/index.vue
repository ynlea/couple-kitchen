<template>
  <view :class="['custom-tab-shell', themeClass]">
    <view class="tab-bar">
      <button
        v-for="item in tabs"
        :key="item.key"
        class="tab-item"
        :class="{ 'tab-item--active': item.key === current }"
        :aria-label="item.label"
        @tap="navigate(item)"
      >
        <view class="tab-item__halo">
          <line-icon class="tab-item__icon" :name="item.icon" size="48rpx" />
        </view>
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
  padding: 10rpx 20rpx env(safe-area-inset-bottom);
  background: var(--surface);
  border-top: 2rpx solid var(--border-soft);
  box-shadow: 0 -6rpx 24rpx var(--ink-shadow);
}

.tab-item {
  position: relative;
  display: flex;
  min-width: 0;
  height: 98rpx;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-body);
}

.tab-item--active {
  color: var(--primary);
}

.tab-item__halo {
  display: flex;
  width: 72rpx;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  background: transparent;
  transition: background-color 180ms ease, transform 180ms ease;
}

.tab-item--active .tab-item__halo {
  background: var(--tab-halo);
  transform: translateY(-2rpx);
}

.tab-item__icon {
  position: relative;
  width: 48rpx;
  height: 48rpx;
  opacity: 0.66;
  transform: scale(0.94);
  transition: opacity 180ms ease, transform 180ms ease;
}

.tab-item--active .tab-item__icon {
  opacity: 1;
  transform: scale(1.06);
}

.tab-item__label {
  font-family: var(--font-body);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.2;
}

.tab-item--active .tab-item__label {
  font-weight: 600;
}
</style>
