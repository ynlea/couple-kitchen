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
import { HEALTH_CYCLE_ICONS, type HealthCycleIconName } from '../health-cycle-icons'

const props = withDefaults(defineProps<{
  name: HealthCycleIconName
  size?: string
}>(), {
  size: '48rpx'
})

const iconSrc = computed(() => HEALTH_CYCLE_ICONS[props.name])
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
