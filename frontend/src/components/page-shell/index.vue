<template>
  <view :class="['app-shell', themeClass]">
    <view class="status-bar">
      <text>9:41</text>
      <text>📱 📶 100%</text>
    </view>

    <scroll-view scroll-y class="page-scroll">
      <view class="page-content">
        <slot />
      </view>
    </scroll-view>

    <slot name="floating" />
    <app-tab-bar v-if="currentTab" :current="currentTab" />
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { useThemeStore } from '../../stores/theme'
import AppTabBar from '../app-tab-bar/index.vue'

defineProps<{
  currentTab?: PrimaryTabKey
}>()

const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
</script>
