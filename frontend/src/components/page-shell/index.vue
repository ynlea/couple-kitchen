<template>
  <view :class="['app-shell', props.embedded ? 'app-shell--embedded' : themeClass, hasHeader ? 'app-shell--with-header' : '', props.showBack ? 'app-shell--with-back' : '', props.currentTab ? '' : 'app-shell--without-tab', props.immersive ? 'app-shell--immersive' : '']" :style="shellStyle">
    <view v-if="hasHeader" :class="['app-shell__header', { 'app-shell__header--title-only': !props.showBack, 'app-shell__header--scrolled': !props.immersive && isScrolled, 'app-shell__header--immersive': props.immersive, 'app-shell__header--compact': props.immersive && isCompactHeaderVisible }]">
      <view v-if="props.showBack" class="app-shell__back" aria-label="返回" role="button" @tap="handleBack">
        <line-icon name="arrow-left" size="42rpx" />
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

    <app-tab-bar v-if="props.currentTab && !props.embedded" :current="props.currentTab" />
    <slot name="floating" />
  </view>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref, watch } from 'vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { useThemeStore } from '../../stores/theme'
import AppTabBar from '../app-tab-bar/index.vue'
import LineIcon from '../line-icon/index.vue'
import { replaceAppRoute } from '../../utils/navigation'
import { syncCurrentPageThemeChrome } from '../../utils/page-theme-meta'

const props = withDefaults(defineProps<{
  currentTab?: PrimaryTabKey
  embedded?: boolean
  scrollable?: boolean
  showBack?: boolean
  backTitle?: string
  pageTitle?: string
  backFallbackUrl?: string
  immersive?: boolean
  compactTitleThreshold?: number
  interceptBack?: boolean
}>(), {
  embedded: false,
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
const isScrolled = ref(false)

function syncNativePageChrome () {
  if (props.embedded) return
  syncCurrentPageThemeChrome(themeStore.currentTheme)
}

watch(() => themeStore.currentTheme, () => syncNativePageChrome(), { immediate: true })
useDidShow(() => syncNativePageChrome())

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
  isScrolled.value = scrollTop > 12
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
}

.app-shell--embedded {
  background: transparent;
  background-color: transparent;
}

.app-shell--embedded::before,
.app-shell--embedded::after {
  display: none;
}

.app-shell__header {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  z-index: 20;
  display: flex;
  height: calc(var(--status-safe-top) + 96rpx);
  padding: calc(var(--status-safe-top) + 2rpx) var(--capsule-safe-right) 2rpx 18rpx;
  align-items: center;
  border-bottom: 1rpx solid transparent;
  transition: background-color 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
}

.app-shell__header--scrolled {
  background: var(--surface);
  border-bottom-color: var(--border-soft);
  box-shadow: var(--card-shadow-sm);
  backdrop-filter: blur(18rpx);
  -webkit-backdrop-filter: blur(18rpx);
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
  background: transparent;
}

.page-content--fixed {
  min-height: 100%;
}

.app-shell__header--title-only {
  padding-left: 32rpx;
}

.app-shell__back {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  margin-right: 8rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--text);
}

.app-shell__back-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 600;
  letter-spacing: 0.4rpx;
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
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--surface);
  box-shadow: var(--card-shadow-sm);
}

.app-shell__header--compact {
  background: var(--surface);
  box-shadow: var(--card-shadow-sm);
}

.app-shell__header--compact .app-shell__back {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}
</style>
