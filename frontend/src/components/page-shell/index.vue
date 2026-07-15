<template>
  <view :class="['app-shell', themeClass, hasHeader ? 'app-shell--with-header' : '', props.showBack ? 'app-shell--with-back' : '', props.currentTab ? '' : 'app-shell--without-tab', props.immersive ? 'app-shell--immersive' : '']" :style="shellStyle">
    <!-- 和纸胶带装饰条 -->
    <view class="washi-strip" />

    <view v-if="hasHeader" :class="['app-shell__header', { 'app-shell__header--title-only': !props.showBack, 'app-shell__header--immersive': props.immersive, 'app-shell__header--compact': props.immersive && isCompactHeaderVisible }]">
      <view v-if="props.showBack" class="app-shell__back" aria-label="返回" role="button" @tap="handleBack">
        <line-icon name="arrow-left" size="54rpx" />
      </view>
      <text v-if="headerTitle && (!props.immersive || isCompactHeaderVisible)" class="app-shell__back-title">{{ headerTitle }}</text>
      <slot name="headerAction" />
    </view>

    <scroll-view v-if="props.scrollable" :scroll-y="true" class="page-scroll" @scroll="handleScroll" @scrolltolower="emit('scrolltolower')">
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
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref } from 'vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { useThemeStore } from '../../stores/theme'
import LineIcon from '../line-icon/index.vue'
import { replaceAppRoute } from '../../utils/navigation'

const props = withDefaults(defineProps<{
  currentTab?: PrimaryTabKey
  scrollable?: boolean
  showBack?: boolean
  backTitle?: string
  pageTitle?: string
  backFallbackUrl?: string
  immersive?: boolean
  compactTitleThreshold?: number
  interceptBack?: boolean
}>(), {
  scrollable: true,
  showBack: false,
  backTitle: '',
  pageTitle: '',
  backFallbackUrl: '',
  immersive: false,
  compactTitleThreshold: 260,
  interceptBack: false
})

const emit = defineEmits<{
  scroll: [scrollTop: number]
  scrolltolower: []
  back: []
}>()

const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
const headerTitle = computed(() => props.backTitle || props.pageTitle)
const hasHeader = computed(() => props.showBack || Boolean(headerTitle.value))
const statusBarHeight = getStatusBarHeight()
const capsuleRightInset = getCapsuleRightInset()
const shellStyle = computed(() => ({
  '--status-safe-top': `${statusBarHeight}px`,
  '--capsule-safe-right': `${capsuleRightInset}px`
}))
const isCompactHeaderVisible = ref(false)

function getStatusBarHeight () {
  try {
    return Taro.getSystemInfoSync().statusBarHeight ?? 0
  } catch {
    return 0
  }
}

function getCapsuleRightInset () {
  try {
    const systemInfo = Taro.getSystemInfoSync()
    const capsule = Taro.getMenuButtonBoundingClientRect()
    if (capsule.left > 0 && systemInfo.windowWidth > capsule.left) {
      return systemInfo.windowWidth - capsule.left + 8
    }
  } catch {
    return 88
  }

  return 88
}

function handleBack () {
  if (props.interceptBack) {
    emit('back')
    return
  }

  const pages = Taro.getCurrentPages()

  if (pages.length > 1) {
    Taro.navigateBack()
    return
  }

  if (props.backFallbackUrl) {
    void replaceAppRoute(props.backFallbackUrl)
  }
}

interface ShellScrollEvent {
  detail?: {
    scrollTop?: number
  }
}

function handleScroll (event: ShellScrollEvent) {
  const scrollTop = event.detail?.scrollTop ?? 0
  isCompactHeaderVisible.value = scrollTop >= props.compactTitleThreshold
  emit('scroll', scrollTop)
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
  right: var(--capsule-safe-right);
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

.app-shell--immersive.app-shell--with-header .page-scroll {
  padding-top: 0;
}

.app-shell--immersive > .washi-strip {
  display: none;
}

.app-shell--without-tab .page-scroll,
.app-shell--without-tab .page-scroll--fixed {
  padding-bottom: env(safe-area-inset-bottom);
}

.app-shell:not(.app-shell--without-tab) .page-scroll,
.app-shell:not(.app-shell--without-tab) .page-scroll--fixed {
  padding-bottom: calc(var(--tab-height) + env(safe-area-inset-bottom));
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

.app-shell__header--immersive {
  left: 0;
  right: 0;
  top: 0;
  height: calc(var(--status-safe-top) + 96rpx);
  padding: var(--status-safe-top) var(--capsule-safe-right) 0 24rpx;
  transition: background-color 160ms ease, box-shadow 160ms ease;
}

.app-shell__header--immersive .app-shell__back {
  width: 72rpx;
  height: 72rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.72);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 6rpx 20rpx rgba(73, 44, 55, 0.16);
}

.app-shell__header--compact {
  background: rgba(255, 249, 250, 0.96);
  box-shadow: 0 2rpx 14rpx rgba(122, 72, 91, 0.12);
}

.app-shell__header--compact .app-shell__back {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}
</style>
