import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import type { PrimaryTabKey } from '../constants/navigation'

/**
 * 单页主容器的页签状态：
 * - 四个主分页共享同一个微信 Page（pages/menu/index），首次切换也不创建新 WebView，彻底避免闪屏。
 * - 懒挂载 + v-show 常驻，保留各页签滚动位置与筛选状态。
 */
export const usePrimaryTabStore = defineStore('primary-tab', () => {
  const activeTab = ref<PrimaryTabKey>('menu')
  const mountedTabs = reactive<Record<PrimaryTabKey, boolean>>({
    menu: true,
    orders: false,
    discover: false,
    profile: false
  })

  function setActiveTab (tab: PrimaryTabKey) {
    mountedTabs[tab] = true
    activeTab.value = tab
  }

  return {
    activeTab,
    mountedTabs,
    setActiveTab
  }
})
