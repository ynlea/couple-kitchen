<template>
  <view :class="['app-shell', themeClass]">
    <scroll-view v-if="scrollable" scroll-y class="page-scroll">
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
    <app-tab-bar v-if="currentTab" :current="currentTab" />
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PrimaryTabKey } from '../../constants/navigation'
import { useThemeStore } from '../../stores/theme'
import AppTabBar from '../app-tab-bar/index.vue'

withDefaults(defineProps<{
  currentTab?: PrimaryTabKey
  scrollable?: boolean
}>(), {
  scrollable: true
})

const themeStore = useThemeStore()
const themeClass = computed(() => themeStore.currentThemeOption.className)
</script>
