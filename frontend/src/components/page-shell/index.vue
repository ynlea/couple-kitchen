<template>
  <view :class="['app-shell', themeClass, props.showBack ? 'app-shell--with-back' : '', props.currentTab ? '' : 'app-shell--without-tab']" :style="shellStyle">
    <!-- 和纸胶带装饰条 -->
    <view class="washi-strip" />

    <view v-if="props.showBack" class="app-shell__header">
      <view class="app-shell__back" aria-label="返回" @tap="handleBack">
        <line-icon name="arrow-left" size="54rpx" />
      </view>
      <text v-if="props.backTitle" class="app-shell__back-title">{{ props.backTitle }}</text>
    </view>

    <scroll-view v-if="props.scrollable" :scroll-y="true" class="page-scroll">
      <view class="page-content">
        <slot />
      </view>
    </scroll-view>
    <view v-else class="page-scroll page-scroll--fixed">
      <view class="page-content page-content--fixed">
        <slot />
      </view>
    </view>

    <slot name="floating" />
    <app-tab-bar v-if="props.currentTab" :current="props.currentTab" />
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed } from 'vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { useThemeStore } from '../../stores/theme'
import AppTabBar from '../app-tab-bar/index.vue'
import LineIcon from '../line-icon/index.vue'

const props = withDefaults(defineProps<{
  currentTab?: PrimaryTabKey
  scrollable?: boolean
  showBack?: boolean
  backTitle?: string
  backFallbackUrl?: string
}>(), {
  scrollable: true,
  showBack: false,
  backTitle: '',
  backFallbackUrl: ''
})

const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
const statusBarHeight = getStatusBarHeight()
const shellStyle = computed(() => ({
  '--status-safe-top': `${statusBarHeight}px`
}))

function getStatusBarHeight () {
  try {
    return Taro.getSystemInfoSync().statusBarHeight ?? 0
  } catch {
    return 0
  }
}

function handleBack () {
  const pages = Taro.getCurrentPages()

  if (pages.length > 1) {
    Taro.navigateBack()
    return
  }

  if (props.backFallbackUrl) {
    Taro.redirectTo({ url: props.backFallbackUrl })
  }
}
</script>

<style lang="scss">
.app-shell--with-back .page-scroll,
.app-shell--with-back .page-scroll--fixed {
  padding-top: calc(var(--status-safe-top) + 96rpx);
}

.app-shell--without-tab .page-scroll,
.app-shell--without-tab .page-scroll--fixed {
  padding-bottom: env(safe-area-inset-bottom);
}

.app-shell__header {
  position: absolute;
  left: 18rpx;
  top: calc(var(--status-safe-top) + 2rpx);
  z-index: 20;
  display: flex;
  height: 92rpx;
  align-items: center;
  max-width: calc(100% - 180rpx);
}

.app-shell__back {
  display: flex;
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.app-shell__back-title {
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
