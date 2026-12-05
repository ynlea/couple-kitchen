<template>
  <view class="ck-tab-dock" role="tablist" aria-label="主导航栏">
    <view class="ck-tab-capsule">
      <view
        v-for="item in tabs"
        :key="item.key"
        :class="['ck-tab-item', { 'ck-tab-item--active': item.key === activeTab }]"
        hover-class="ck-tab-item--pressed"
        :hover-stay-time="80"
        role="tab"
        :aria-selected="item.key === activeTab"
        :aria-label="item.label"
        @tap="handleSelectTab(item.key)"
      >
        <view class="ck-tab-item__pill">
          <view class="ck-tab-item__icon-wrap">
            <line-icon class="ck-tab-item__icon" :name="item.icon" size="42rpx" />
          </view>
          <text class="ck-tab-item__label">{{ item.label }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { computed, onBeforeUnmount, ref } from 'vue'
import { PRIMARY_TABS, type PrimaryTabKey } from '../../constants/navigation'
import { triggerLightHaptic } from '../../utils/haptics'
import { switchPrimaryTab, type PrimaryTabRoute } from '../../utils/navigation'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { createTabSwitchController } from '../../utils/tab-bar'
import LineIcon from '../line-icon/index.vue'

const props = withDefaults(defineProps<{
  current: PrimaryTabKey
  inPage?: boolean
}>(), {
  inPage: false
})

const emit = defineEmits<{
  select: [key: PrimaryTabKey]
}>()

const tabs = PRIMARY_TABS
const pendingTab = ref<PrimaryTabKey | null>(null)

const controller = createTabSwitchController({
  getCurrentRoute: () => {
    try {
      const pages = Taro.getCurrentPages()
      return pages.length ? (pages[pages.length - 1]?.route ?? '') : ''
    } catch {
      return ''
    }
  },
  switchTab: (route) => switchPrimaryTab(route as PrimaryTabRoute),
  onTapFeedback: () => {
    triggerLightHaptic()
    topUpSubscriptionsOnUserGesture()
  },
  onTargetChange: (target) => {
    pendingTab.value = target
  }
})

const activeTab = computed<PrimaryTabKey>(() => (
  props.inPage ? props.current : (pendingTab.value ?? props.current)
))

function handleSelectTab (key: PrimaryTabKey) {
  if (props.inPage) {
    if (key === props.current) return
    try {
      triggerLightHaptic()
      topUpSubscriptionsOnUserGesture()
    } catch {
      // 触感或订阅补齐异常不影响页签切换
    }
    emit('select', key)
    return
  }
  void controller.selectTab(key)
}

useDidShow(() => {
  controller.clearPending()
})

useDidHide(() => {
  controller.clearPending()
})

onBeforeUnmount(() => {
  controller.clearPending()
})
</script>

<style lang="scss">
.ck-tab-dock {
  position: fixed;
  right: 26rpx;
  bottom: calc(16rpx + env(safe-area-inset-bottom));
  left: 26rpx;
  z-index: 90;
  pointer-events: none;
}

.ck-tab-capsule {
  pointer-events: auto;
  display: flex;
  align-items: center;
  height: 108rpx;
  padding: 8rpx 10rpx;
  border: 1rpx solid var(--border);
  border-radius: 999rpx;
  background: var(--surface);
  box-shadow:
    0 14rpx 36rpx var(--ink-shadow),
    0 2rpx 12rpx var(--brand-shadow),
    inset 0 1rpx 0 rgba(255, 255, 255, 0.42);
  backdrop-filter: blur(22rpx);
  -webkit-backdrop-filter: blur(22rpx);
  box-sizing: border-box;
}

.ck-tab-item {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0 4rpx;
  color: var(--text-secondary);
  transition: transform 140ms ease;
}

.ck-tab-item--pressed {
  transform: scale(0.95);
}

.ck-tab-item__pill {
  position: relative;
  display: flex;
  width: 100%;
  height: 90rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  border: 1rpx solid transparent;
  border-radius: 999rpx;
  background: transparent;
  transition:
    background-color 200ms ease,
    border-color 200ms ease,
    box-shadow 200ms ease,
    transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.ck-tab-item__icon-wrap {
  display: flex;
  width: 44rpx;
  height: 44rpx;
  align-items: center;
  justify-content: center;
  opacity: 0.72;
  transform: scale(0.94);
  transition: opacity 200ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.ck-tab-item__icon {
  display: flex;
}

.ck-tab-item__label {
  color: inherit;
  font-family: var(--font-body);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: 0.4rpx;
  transition: color 200ms ease;
}

.ck-tab-item--active {
  color: var(--primary-strong);
}

.ck-tab-item--active .ck-tab-item__pill {
  border-color: var(--border-soft);
  background: var(--tab-halo);
  box-shadow: 0 4rpx 14rpx var(--brand-shadow);
}

.ck-tab-item--active .ck-tab-item__icon-wrap {
  opacity: 1;
  transform: translateY(-2rpx) scale(1.08);
}

.ck-tab-item--active .ck-tab-item__label {
  font-weight: 700;
}

// ── 主题精细质感增强 ──
.theme-cloud-frosting .ck-tab-capsule {
  background: rgba(251, 249, 255, 0.90);
  border-color: rgba(164, 150, 246, 0.34);
  box-shadow:
    0 16rpx 38rpx rgba(118, 102, 238, 0.14),
    0 4rpx 14rpx rgba(244, 158, 214, 0.12),
    inset 0 1rpx 0 rgba(255, 255, 255, 0.72);
}

.theme-cloud-frosting .ck-tab-item--active .ck-tab-item__pill {
  background: linear-gradient(135deg, rgba(186, 168, 255, 0.36), rgba(255, 186, 224, 0.34));
  border-color: rgba(164, 148, 252, 0.32);
  box-shadow: 0 6rpx 16rpx rgba(132, 116, 246, 0.22);
}

.theme-starry-taro .ck-tab-capsule {
  background: linear-gradient(155deg, rgba(34, 25, 68, 0.92), rgba(20, 15, 44, 0.94));
  border-color: rgba(214, 192, 255, 0.28);
  box-shadow:
    0 18rpx 42rpx rgba(5, 3, 16, 0.58),
    0 0 24rpx rgba(168, 132, 255, 0.16),
    inset 0 1rpx 0 rgba(246, 236, 255, 0.18);
}

.theme-starry-taro .ck-tab-item {
  color: #b8a8d9;
}

.theme-starry-taro .ck-tab-item--active {
  color: #f2d996;
}

.theme-starry-taro .ck-tab-item--active .ck-tab-item__pill {
  background: linear-gradient(135deg, rgba(186, 148, 255, 0.30), rgba(242, 217, 150, 0.22));
  border-color: rgba(242, 217, 150, 0.34);
  box-shadow: 0 0 20rpx rgba(186, 148, 255, 0.30);
}
</style>
