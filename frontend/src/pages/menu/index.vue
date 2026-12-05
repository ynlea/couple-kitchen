<template>
  <view :class="['app-shell', 'home-tab-host', themeClass]">
    <view v-show="activeTab === 'menu'" class="home-tab-pane">
      <menu-tab-view :active="activeTab === 'menu'" />
    </view>
    <view v-if="mountedTabs.orders" v-show="activeTab === 'orders'" class="home-tab-pane">
      <orders-tab-view :active="activeTab === 'orders'" />
    </view>
    <view v-if="mountedTabs.discover" v-show="activeTab === 'discover'" class="home-tab-pane">
      <discover-tab-view :active="activeTab === 'discover'" />
    </view>
    <view v-if="mountedTabs.profile" v-show="activeTab === 'profile'" class="home-tab-pane">
      <profile-tab-view :active="activeTab === 'profile'" />
    </view>
    <app-tab-bar :current="activeTab" :in-page="true" @select="handleSelectTab" />
  </view>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import { computed, watch } from 'vue'
import AppTabBar from '../../components/app-tab-bar/index.vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { usePrimaryTabStore } from '../../stores/primary-tab'
import { useThemeStore } from '../../stores/theme'
import { syncCurrentPageThemeChrome } from '../../utils/page-theme-meta'
import DiscoverTabView from './discover-tab-view.vue'
import MenuTabView from './menu-tab-view.vue'
import OrdersTabView from './orders-tab-view.vue'
import ProfileTabView from './profile-tab-view.vue'

const primaryTabStore = usePrimaryTabStore()
const themeStore = useThemeStore()

const activeTab = computed(() => primaryTabStore.activeTab)
const mountedTabs = primaryTabStore.mountedTabs
const themeClass = computed(() => themeStore.currentThemeOption.className)

function handleSelectTab (tab: PrimaryTabKey) {
  primaryTabStore.setActiveTab(tab)
}

watch(() => themeStore.currentTheme, (theme) => {
  syncCurrentPageThemeChrome(theme)
}, { immediate: true })

useDidShow(() => {
  syncCurrentPageThemeChrome(themeStore.currentTheme)
})
</script>

<style lang="scss">
.home-tab-host {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
}

.home-tab-pane {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
