<template>
  <view :class="['line-icon', 'van-icon', `van-icon-${iconClass}`]" :style="iconStyle" aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ICON_CLASS_NAMES, type IconName } from '../../constants/icons'

const props = withDefaults(defineProps<{
  name: IconName
  size?: string
  strokeWidth?: number
}>(), {
  size: '40rpx'
})

const iconClass = computed(() => ICON_CLASS_NAMES[props.name])
const iconStyle = computed(() => ({
  width: props.size,
  height: props.size,
  fontSize: props.size
}))
</script>

<style lang="scss">
.line-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: currentColor;
  overflow: visible;
  line-height: 1.2;
}

.line-icon::before {
  line-height: 1;
}
</style>
