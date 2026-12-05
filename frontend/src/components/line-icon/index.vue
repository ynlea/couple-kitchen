<template>
  <view
    v-if="vectorKind"
    class="line-icon line-icon--vector"
    :class="[`line-icon--${vectorKind}`, deco ? 'line-icon--deco' : '']"
    :style="iconStyle"
    :aria-hidden="!deco"
  />
  <image
    v-else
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
import { useThemeStore } from '../../stores/theme'
import type { ThemeName } from '../../themes/types'
import { resolveThemeIcon } from '../../themes/resolve-icon'

// 高频小控件改为圆润几何线条，避免手绘水彩在极小尺寸下糊成一团
const VECTOR_ICON_KINDS: Partial<Record<IconName, string>> = {
  'arrow-left': 'arrow-left',
  'arrow-right': 'arrow-right',
  close: 'close',
  plus: 'plus',
  search: 'search',
  check: 'check',
  'quantity-add-deco': 'qty-add',
  'quantity-minus-deco': 'qty-minus'
}

// 复古像素主题下这些高频控件直接采用像素画精灵图，保持清晰锐利的像素颗粒
const PIXEL_ART_OVERRIDE_ICONS = new Set<IconName>([
  'arrow-left',
  'arrow-right',
  'search',
  'quantity-add-deco',
  'quantity-minus-deco'
])

const props = withDefaults(defineProps<{
  name: IconName
  size?: string
  strokeWidth?: number
  /** 装饰模式：不加 flex-shrink 约束，允许自然尺寸 */
  deco?: boolean
  /** Override store theme for fixed previews (e.g. theme settings cards). */
  theme?: ThemeName
}>(), {
  size: '48rpx',
  strokeWidth: 2
})

const themeStore = useThemeStore()

const activeTheme = computed<ThemeName>(() => props.theme ?? themeStore.currentTheme)

const vectorKind = computed(() => {
  if (activeTheme.value === 'retro-pixel' && PIXEL_ART_OVERRIDE_ICONS.has(props.name)) {
    return ''
  }
  return VECTOR_ICON_KINDS[props.name] ?? ''
})

const iconSrc = computed(() => {
  if (vectorKind.value) return ''
  return resolveThemeIcon(activeTheme.value, props.name)
})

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

.line-icon--vector {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  overflow: visible;
}

.line-icon--arrow-left::before,
.line-icon--arrow-left::after {
  content: '';
  position: absolute;
  left: 34%;
  top: 50%;
  width: 34%;
  height: 9%;
  border-radius: 999rpx;
  background: currentColor;
  transform-origin: 13.2% 50%;
}

.line-icon--arrow-left::before {
  transform: translateY(-50%) rotate(-45deg);
}

.line-icon--arrow-left::after {
  transform: translateY(-50%) rotate(45deg);
}

.line-icon--arrow-right::before,
.line-icon--arrow-right::after {
  content: '';
  position: absolute;
  right: 34%;
  top: 50%;
  width: 34%;
  height: 9%;
  border-radius: 999rpx;
  background: currentColor;
  transform-origin: 86.8% 50%;
}

.line-icon--arrow-right::before {
  transform: translateY(-50%) rotate(45deg);
}

.line-icon--arrow-right::after {
  transform: translateY(-50%) rotate(-45deg);
}

.line-icon--close::before,
.line-icon--close::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 52%;
  height: 9%;
  border-radius: 999rpx;
  background: currentColor;
}

.line-icon--close::before {
  transform: translate(-50%, -50%) rotate(45deg);
}

.line-icon--close::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}

.line-icon--plus::before,
.line-icon--plus::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  border-radius: 999rpx;
  background: currentColor;
  transform: translate(-50%, -50%);
}

.line-icon--plus::before {
  width: 52%;
  height: 9%;
}

.line-icon--plus::after {
  width: 9%;
  height: 52%;
}

.line-icon--search::before {
  content: '';
  position: absolute;
  left: 14%;
  top: 14%;
  width: 50%;
  height: 50%;
  border: 3.5rpx solid currentColor;
  border-radius: 50%;
  box-sizing: border-box;
}

.line-icon--search::after {
  content: '';
  position: absolute;
  left: 52%;
  top: 56.7%;
  width: 32%;
  height: 10%;
  border-radius: 999rpx;
  background: currentColor;
  transform-origin: 15.6% 50%;
  transform: translateY(-50%) rotate(45deg);
}

.line-icon--check::before,
.line-icon--check::after {
  content: '';
  position: absolute;
  left: 40%;
  top: 66%;
  height: 9%;
  border-radius: 999rpx;
  background: currentColor;
}

.line-icon--check::before {
  width: 26%;
  transform-origin: 17% 50%;
  transform: translate(-17%, -50%) rotate(-135deg);
}

.line-icon--check::after {
  width: 46%;
  transform-origin: 10% 50%;
  transform: translate(-10%, -50%) rotate(-45deg);
}

.line-icon--qty-add {
  border-radius: 999rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: 0 6rpx 14rpx var(--brand-shadow);
}

.line-icon--qty-add::before,
.line-icon--qty-add::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  border-radius: 999rpx;
  background: #fff;
  transform: translate(-50%, -50%);
}

.line-icon--qty-add::before {
  width: 42%;
  height: 8.5%;
}

.line-icon--qty-add::after {
  width: 8.5%;
  height: 42%;
}

.line-icon--qty-minus {
  border: 1.5rpx solid var(--border-strong);
  border-radius: 999rpx;
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.line-icon--qty-minus::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 40%;
  height: 8.5%;
  border-radius: 999rpx;
  background: var(--primary);
  transform: translate(-50%, -50%);
}
</style>
