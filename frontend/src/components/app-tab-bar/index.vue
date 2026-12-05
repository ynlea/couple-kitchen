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
  background: linear-gradient(155deg, rgba(78, 56, 148, 0.68), rgba(46, 32, 98, 0.74));
  border-color: rgba(232, 214, 255, 0.36);
  box-shadow:
    0 18rpx 42rpx rgba(12, 7, 36, 0.42),
    0 0 26rpx rgba(190, 152, 255, 0.22),
    inset 0 1.5rpx 0 rgba(255, 246, 255, 0.28);
}

.theme-starry-taro .ck-tab-item {
  color: #cbbce8;
}

.theme-starry-taro .ck-tab-item--active {
  color: #f7e1a0;
}

.theme-starry-taro .ck-tab-item--active .ck-tab-item__pill {
  background: linear-gradient(135deg, rgba(196, 160, 255, 0.36), rgba(247, 225, 160, 0.26));
  border-color: rgba(247, 225, 160, 0.42);
  box-shadow: 0 0 22rpx rgba(196, 160, 255, 0.34);
}

.theme-moonlit-pearl .ck-tab-capsule {
  background: linear-gradient(
    135deg,
    rgba(250, 253, 255, 0.94) 0%,
    rgba(241, 248, 255, 0.91) 54%,
    rgba(252, 244, 252, 0.91) 100%
  );
  border-color: rgba(128, 174, 226, 0.46);
  box-shadow:
    0 16rpx 40rpx rgba(60, 104, 162, 0.15),
    0 4rpx 16rpx rgba(236, 192, 224, 0.18),
    inset 0 2rpx 0 rgba(255, 255, 255, 0.98),
    inset 0 -2rpx 8rpx rgba(164, 208, 250, 0.18);
}

.theme-moonlit-pearl .ck-tab-item--active {
  color: #2f62a8;
}

.theme-moonlit-pearl .ck-tab-item--active .ck-tab-item__pill {
  background: linear-gradient(
    135deg,
    rgba(148, 204, 254, 0.40) 0%,
    rgba(246, 198, 232, 0.34) 56%,
    rgba(248, 222, 162, 0.32) 100%
  );
  border-color: rgba(128, 174, 226, 0.44);
  box-shadow:
    0 6rpx 18rpx rgba(84, 144, 214, 0.22),
    inset 0 1.5rpx 0 rgba(255, 255, 255, 0.92);
}

.theme-retro-pixel .ck-tab-capsule {
  padding: 6rpx 10rpx;
  border: 0;
  border-radius: 0;
  background-color: #fff8e6;
  background-image:
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(180deg, #ffffff 0, #ffffff 4rpx, transparent 4rpx),
    linear-gradient(0deg, #e8d3a6 0, #e8d3a6 5rpx, transparent 5rpx),
    radial-gradient(2rpx 2rpx at 6rpx 6rpx, rgba(164, 126, 78, 0.16) 99%, transparent 100%);
  background-size: 4rpx 4rpx, 4rpx 4rpx, 4rpx 4rpx, 4rpx 4rpx, 100% 100%, 100% 100%, 12rpx 12rpx;
  background-position: 0 0, 100% 0, 0 100%, 100% 100%, 0 0, 0 0, 0 0;
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat;
  box-shadow:
    0 -8rpx 0 -4rpx #4a3226,
    0 8rpx 0 -4rpx #4a3226,
    -8rpx 0 0 -4rpx #4a3226,
    8rpx 0 0 -4rpx #4a3226,
    4rpx 8rpx 0 -2rpx #4a3226,
    8rpx 4rpx 0 -2rpx #4a3226;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.theme-retro-pixel .ck-tab-item {
  color: #7c5c49;
}

.theme-retro-pixel .ck-tab-item__pill {
  height: 82rpx;
  border: 0;
  border-radius: 0;
}

.theme-retro-pixel .ck-tab-item__icon-wrap {
  opacity: 0.92;
  transform: scale(1);
}

.theme-retro-pixel .ck-tab-item--active {
  color: #4a3226;
}

.theme-retro-pixel .ck-tab-item--active .ck-tab-item__pill {
  background-color: #ffd452;
  background-image:
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(#4a3226, #4a3226),
    linear-gradient(180deg, #fff6be 0, #fff6be 4rpx, transparent 4rpx),
    linear-gradient(0deg, #d48d16 0, #d48d16 5rpx, transparent 5rpx),
    linear-gradient(45deg, rgba(255, 250, 220, 0.34) 25%, transparent 25%, transparent 75%, rgba(255, 250, 220, 0.34) 75%),
    linear-gradient(45deg, rgba(255, 250, 220, 0.34) 25%, transparent 25%, transparent 75%, rgba(255, 250, 220, 0.34) 75%);
  background-size: 3rpx 3rpx, 3rpx 3rpx, 3rpx 3rpx, 3rpx 3rpx, 100% 100%, 100% 100%, 10rpx 10rpx, 10rpx 10rpx;
  background-position: 0 0, 100% 0, 0 100%, 100% 100%, 0 0, 0 0, 0 0, 5rpx 5rpx;
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat, repeat;
  box-shadow:
    0 -6rpx 0 -3rpx #4a3226,
    0 6rpx 0 -3rpx #4a3226,
    -6rpx 0 0 -3rpx #4a3226,
    6rpx 0 0 -3rpx #4a3226;
}

.theme-retro-pixel .ck-tab-item--active .ck-tab-item__icon-wrap {
  opacity: 1;
  transform: translateY(-2rpx) scale(1.06);
}

.theme-retro-pixel .ck-tab-item--active .ck-tab-item__label {
  font-weight: 800;
}
</style>
