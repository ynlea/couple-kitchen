<template>
  <page-shell :scrollable="false" />
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import PageShell from '../../components/page-shell/index.vue'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import { switchPrimaryTab } from '../../utils/navigation'

useDidShow(() => {
  void switchPrimaryTab(DISCOVER_ROUTE)
})
</script>
