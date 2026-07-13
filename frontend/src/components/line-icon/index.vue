<template>
  <image
    class="line-icon"
    :class="[deco ? 'line-icon--deco' : '']"
    :src="iconSrc"
    :style="iconStyle"
    mode="aspectFit"
    :aria-hidden="!deco"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { IconName } from '../../constants/icons'
import { resolveSakuraLineIcon } from '../../constants/sakura-line-icons'

const props = withDefaults(defineProps<{
  name: IconName
  size?: string
  strokeWidth?: number
  /** 装饰模式：不加 flex-shrink 约束，允许自然尺寸 */
  deco?: boolean
}>(), {
  size: '48rpx',
  strokeWidth: 2
})

const iconSrc = computed(() => resolveSakuraLineIcon(props.name))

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

.line-icon--deco {
  flex-shrink: 1;
  flex-grow: 0;
}
</style>
