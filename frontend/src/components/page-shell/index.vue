<template>
  <view :class="['app-shell', themeClass, hasHeader ? 'app-shell--with-header' : '', props.showBack ? 'app-shell--with-back' : '', props.currentTab ? '' : 'app-shell--without-tab']" :style="shellStyle">
    <!-- 和纸胶带装饰条 -->
    <view class="washi-strip" />

    <view v-if="hasHeader" :class="['app-shell__header', { 'app-shell__header--title-only': !props.showBack }]">
      <view v-if="props.showBack" class="app-shell__back" aria-label="返回" @tap="handleBack">
        <line-icon name="arrow-left" size="54rpx" />
      </view>
      <text v-if="headerTitle" class="app-shell__back-title">{{ headerTitle }}</text>
      <slot name="headerAction" />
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
  pageTitle?: string
  backFallbackUrl?: string
}>(), {
  scrollable: true,
  showBack: false,
  backTitle: '',
  pageTitle: '',
  backFallbackUrl: ''
})

const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
const headerTitle = computed(() => props.backTitle || props.pageTitle)
const hasHeader = computed(() => props.showBack || Boolean(headerTitle.value))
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
.app-shell {
  position: relative;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}

.app-shell__header {
  position: fixed;
  left: 18rpx;
  right: 162rpx;
  top: calc(var(--status-safe-top) + 2rpx);
  z-index: 20;
  display: flex;
  height: 92rpx;
  align-items: center;
}

.app-shell--with-header .page-scroll,
.app-shell--with-header .page-scroll--fixed {
  padding-top: calc(var(--status-safe-top) + 96rpx);
}

.app-shell--without-tab .page-scroll,
.app-shell--without-tab .page-scroll--fixed {
  padding-bottom: env(safe-area-inset-bottom);
}

.page-scroll,
.page-scroll--fixed {
  flex: 1;
  min-height: 0;
  background: var(--bg);
}

.page-content--fixed {
  min-height: 100%;
}

.app-shell__header--title-only {
  left: 32rpx;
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
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
