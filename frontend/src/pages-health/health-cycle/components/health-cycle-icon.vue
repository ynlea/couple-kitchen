<template>
  <image
    class="health-cycle-icon"
    :src="iconSrc"
    :style="iconStyle"
    mode="aspectFit"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { HealthCycleIconName } from '../../../themes/health-icons'
import { resolveHealthCycleIcon } from '../../../themes/resolve-icon'
import { useThemeStore } from '../../../stores/theme'

const props = withDefaults(defineProps<{
  name: HealthCycleIconName
  size?: string
}>(), {
  size: '48rpx'
})

const themeStore = useThemeStore()

const iconSrc = computed(() => resolveHealthCycleIcon(themeStore.currentTheme, props.name))
const iconStyle = computed(() => ({
  width: props.size,
  height: props.size
}))
</script>

<style lang="scss">
.health-cycle-icon {
  flex-shrink: 0;
  display: inline-block;
  vertical-align: middle;
}
</style>
