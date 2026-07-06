<template>
  <image
    class="line-icon"
    :src="iconSrc"
    :style="iconStyle"
    mode="aspectFit"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '../../constants/icons'
import { SAKURA_LINE_ICONS } from '../../constants/sakura-line-icons'

const props = withDefaults(defineProps<{
  name: IconName
  size?: string
  strokeWidth?: number
}>(), {
  size: '40rpx'
})

const iconSrc = computed(() => SAKURA_LINE_ICONS[props.name])
const iconStyle = computed(() => ({
  width: props.size,
  height: props.size
}))
</script>

<style lang="scss">
.line-icon {
  flex-shrink: 0;
  display: inline-block;
  vertical-align: middle;
}
</style>
