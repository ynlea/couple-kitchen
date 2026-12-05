<template>
  <view
    v-if="open"
    :class="['app-bottom-sheet__mask', `app-bottom-sheet__mask--${variant}`]"
    @tap="handleMaskTap"
    @touchmove.self.stop.prevent="blockBackgroundScroll"
  >
    <!--
      面板上不要绑 @touchmove：微信里祖先节点的 touchmove 会抢走 scroll-view 的手势。
      遮罩那层的 @touchmove.self 已经足够挡住空白区的穿透。
    -->
    <view :class="['app-bottom-sheet__stage', `app-bottom-sheet__stage--${variant}`]" @tap.stop>
      <view :class="['app-bottom-sheet', `app-bottom-sheet--${variant}`]" :style="panelStyle">
        <view v-if="showHeader" :id="headId" class="app-bottom-sheet__head-shell">
          <view v-if="resolvedShowHandle" class="app-bottom-sheet__handle" />

          <view class="app-bottom-sheet__header">
            <view v-if="slots.icon || icon" class="app-bottom-sheet__icon-badge">
              <slot v-if="slots.icon" name="icon" />
              <line-icon v-else-if="icon" :name="icon" size="38rpx" />
            </view>
            <view class="app-bottom-sheet__heading">
              <text class="app-bottom-sheet__title">{{ title }}</text>
              <text v-if="description" class="app-bottom-sheet__description">{{ description }}</text>
            </view>
            <button
              v-if="showClose"
              class="app-bottom-sheet__close"
              hover-class="app-bottom-sheet__close--pressed"
              aria-label="关闭"
              :disabled="busy"
              @tap.stop="requestClose"
            >
              <line-icon name="close" size="30rpx" />
            </button>
          </view>
        </view>

        <scroll-view
          class="app-bottom-sheet__body"
          :scroll-y="layout.isOverflowing"
          :style="bodyStyle"
        >
          <view
            :id="contentId"
            :class="['app-bottom-sheet__content', { 'app-bottom-sheet__content--flush': noPadding }]"
            @tap="handleContentInteraction"
          >
            <slot />
          </view>
        </scroll-view>

        <view v-if="slots.footer" :id="footId" class="app-bottom-sheet__footer">
          <slot name="footer" />
        </view>
      </view>

      <!-- 居中沉浸式舞台卡（隐藏默认顶栏时），在卡片下方提供一枚通透圆形收起按钮 -->
      <button
        v-if="!showHeader && showClose && variant === 'center'"
        class="app-bottom-sheet__stage-close"
        hover-class="app-bottom-sheet__stage-close--pressed"
        aria-label="关闭"
        :disabled="busy"
        @tap.stop="requestClose"
      >
        <line-icon name="close" size="32rpx" />
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, nextTick, onUnmounted, onUpdated, ref, useSlots, watch } from 'vue'
import type { IconName } from '../../constants/icons'
import { computeModalBodyLayout, type ModalLayoutResult, type ModalVariant } from '../../utils/modal-layout'
import LineIcon from '../line-icon/index.vue'

let sheetUidCounter = 0

const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  description?: string
  icon?: IconName
  busy?: boolean
  closeOnMask?: boolean
  variant?: ModalVariant
  maxHeightRatio?: number
  showHeader?: boolean
  showHandle?: boolean
  showClose?: boolean
  noPadding?: boolean
  contentKey?: string | number
}>(), {
  title: '',
  description: '',
  icon: undefined,
  busy: false,
  closeOnMask: true,
  variant: 'sheet',
  maxHeightRatio: undefined,
  showHeader: true,
  showHandle: undefined,
  showClose: true,
  noPadding: false,
  contentKey: ''
})

const emit = defineEmits<{
  close: []
}>()

const slots = useSlots()
const uid = `app-sheet-${++sheetUidCounter}`
const headId = `${uid}-head`
const contentId = `${uid}-content`
const footId = `${uid}-foot`

const hasStageClose = computed(() => !props.showHeader && props.showClose && props.variant === 'center')
const resolvedShowHandle = computed(() => (
  props.showHandle !== undefined ? props.showHandle : props.variant !== 'center'
))

function getViewportMetrics () {
  try {
    const info = typeof Taro.getWindowInfo === 'function'
      ? Taro.getWindowInfo()
      : Taro.getSystemInfoSync()
    const windowHeight = info.windowHeight || 667
    const safeAreaBottom = info.safeArea && typeof info.safeArea.bottom === 'number'
      ? Math.max(0, windowHeight - info.safeArea.bottom)
      : 0
    return { windowHeight, safeAreaBottom }
  } catch {
    return { windowHeight: 667, safeAreaBottom: 0 }
  }
}

const layout = ref<ModalLayoutResult>(createFallbackLayout())
let measureTimer: ReturnType<typeof setTimeout> | null = null
let secondaryMeasureTimer: ReturnType<typeof setTimeout> | null = null
let measureToken = 0

function createFallbackLayout (): ModalLayoutResult {
  const { windowHeight, safeAreaBottom } = getViewportMetrics()
  const estimatedHead = props.showHeader ? 78 : 0
  const estimatedFoot = slots.footer ? 72 : 0
  return computeModalBodyLayout({
    variant: props.variant,
    windowHeight,
    safeAreaBottom,
    headHeight: estimatedHead,
    footHeight: estimatedFoot,
    contentHeight: null,
    maxHeightRatio: props.maxHeightRatio,
    extraVerticalReservePx: hasStageClose.value ? 60 : 0
  })
}

function clearMeasureTimers () {
  if (measureTimer) {
    clearTimeout(measureTimer)
    measureTimer = null
  }
  if (secondaryMeasureTimer) {
    clearTimeout(secondaryMeasureTimer)
    secondaryMeasureTimer = null
  }
}

function measureContent () {
  if (!props.open) return
  const token = ++measureToken
  const { windowHeight, safeAreaBottom } = getViewportMetrics()

  try {
    const query = Taro.createSelectorQuery()
    query.select(`#${headId}`).boundingClientRect()
    query.select(`#${footId}`).boundingClientRect()
    query.select(`#${contentId}`).boundingClientRect()
    query.exec((results: Array<{ height?: number } | null> | undefined) => {
      if (token !== measureToken || !props.open || !Array.isArray(results)) return
      const headHeight = props.showHeader ? (results[0]?.height ?? 0) : 0
      const footHeight = slots.footer ? (results[1]?.height ?? 0) : 0
      const contentHeight = results[2]?.height ?? null

      layout.value = computeModalBodyLayout({
        variant: props.variant,
        windowHeight,
        safeAreaBottom,
        headHeight,
        footHeight,
        contentHeight,
        maxHeightRatio: props.maxHeightRatio,
        extraVerticalReservePx: hasStageClose.value ? 60 : 0
      })
    })
  } catch {
    layout.value = createFallbackLayout()
  }
}

function scheduleMeasure (includeFollowup = false) {
  if (!props.open) return
  clearMeasureTimers()
  nextTick(() => {
    measureTimer = setTimeout(() => {
      measureTimer = null
      measureContent()
    }, 24)
    if (includeFollowup) {
      secondaryMeasureTimer = setTimeout(() => {
        secondaryMeasureTimer = null
        measureContent()
      }, 140)
    }
  })
}

watch(
  () => [props.open, props.variant, props.maxHeightRatio, props.showHeader, props.title, props.description, props.contentKey] as const,
  ([isOpen], prev) => {
    if (!isOpen) {
      clearMeasureTimers()
      measureToken += 1
      return
    }
    const justOpened = !prev || !prev[0]
    if (justOpened) {
      layout.value = createFallbackLayout()
    }
    scheduleMeasure(justOpened)
  },
  { immediate: true }
)

onUpdated(() => {
  if (props.open) {
    scheduleMeasure(false)
  }
})

onUnmounted(() => {
  clearMeasureTimers()
})

const panelStyle = computed(() => ({
  maxHeight: `${layout.value.maxPanelPx}px`
}))

const bodyStyle = computed(() => {
  if (layout.value.isOverflowing && layout.value.bodyHeightPx != null) {
    return {
      height: `${layout.value.bodyHeightPx}px`
    }
  }
  return {
    height: 'auto',
    maxHeight: `${layout.value.maxBodyPx}px`
  }
})

function handleContentInteraction () {
  // 内容区域内的点击可能展开折叠组、切换提醒开关或增删菜篮，顺手触发一次轻量重测
  scheduleMeasure(false)
}

function requestClose () {
  if (props.busy) return
  emit('close')
}

function handleMaskTap () {
  if (!props.closeOnMask) return
  requestClose()
}

function blockBackgroundScroll () {
  // 遮罩空白区域阻止手势穿透。面板内部不再拦截 touchmove，
  // 否则 scroll-view 的手势会被祖先节点抢走，弹窗内容就滑不动了。
}

defineExpose({
  measure: () => scheduleMeasure(false)
})
</script>

<style lang="scss">
.app-bottom-sheet__mask {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  justify-content: center;
  background: var(--overlay);
  backdrop-filter: blur(12rpx);
  -webkit-backdrop-filter: blur(12rpx);
  box-sizing: border-box;
  animation: sheet-fade-in 190ms ease-out;
}

.app-bottom-sheet__mask--sheet {
  align-items: flex-end;
  padding: 0;
}

.app-bottom-sheet__mask--floating {
  align-items: flex-end;
  padding: 0 24rpx calc(24rpx + env(safe-area-inset-bottom));
}

.app-bottom-sheet__mask--center {
  align-items: center;
  padding: 40rpx 36rpx calc(40rpx + env(safe-area-inset-bottom));
}

.app-bottom-sheet__stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.app-bottom-sheet__stage--center {
  max-width: 650rpx;
}

.app-bottom-sheet {
  display: flex;
  width: 100%;
  height: auto;
  flex-direction: column;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: var(--card);
  box-sizing: border-box;
}

.app-bottom-sheet--sheet {
  border-right: 0;
  border-bottom: 0;
  border-left: 0;
  border-radius: 40rpx 40rpx 0 0;
  padding-bottom: env(safe-area-inset-bottom);
  box-shadow: var(--shadow-lg);
  animation: sheet-slide-up 230ms cubic-bezier(0.22, 1, 0.36, 1);
}

.app-bottom-sheet--floating {
  border-radius: 40rpx;
  box-shadow: var(--modal-shadow);
  animation: sheet-float-up 250ms cubic-bezier(0.22, 1.08, 0.36, 1);
}

.app-bottom-sheet--center {
  border-radius: 40rpx;
  box-shadow: var(--modal-shadow);
  animation: dialog-pop-in 240ms cubic-bezier(0.22, 1.08, 0.36, 1);
}

.app-bottom-sheet__head-shell {
  flex-shrink: 0;
  background: linear-gradient(180deg, var(--primary-bg) 0%, var(--card) 100%);
  border-bottom: 1rpx solid var(--border-soft);
}

.app-bottom-sheet__handle {
  width: 64rpx;
  height: 7rpx;
  margin: 16rpx auto 0;
  border-radius: 999rpx;
  background: var(--border-strong);
  opacity: 0.62;
}

.app-bottom-sheet__header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 28rpx 20rpx;
}

.app-bottom-sheet--center .app-bottom-sheet__header {
  padding-top: 26rpx;
}

.app-bottom-sheet__icon-badge {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--card);
  color: var(--primary);
  box-shadow: var(--card-shadow-sm);
}

.app-bottom-sheet__heading {
  min-width: 0;
  flex: 1;
}

.app-bottom-sheet__title,
.app-bottom-sheet__description {
  display: block;
}

.app-bottom-sheet__title {
  color: var(--text);
  font-size: 31rpx;
  font-weight: 700;
  line-height: 1.3;
}

.app-bottom-sheet__description {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.app-bottom-sheet__close {
  display: flex;
  width: 56rpx;
  height: 56rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text-secondary);
  box-shadow: var(--card-shadow-sm);
  transition: transform 120ms ease;
}

.app-bottom-sheet__close--pressed {
  transform: scale(0.9);
}

.app-bottom-sheet__close::after,
.app-bottom-sheet__stage-close::after {
  border: 0;
}

.app-bottom-sheet__close[disabled],
.app-bottom-sheet__stage-close[disabled] {
  opacity: 0.48;
}

.app-bottom-sheet__body {
  width: 100%;
  background: var(--card);
  box-sizing: border-box;
}

.app-bottom-sheet__content {
  padding: 22rpx 28rpx 26rpx;
  box-sizing: border-box;
}

.app-bottom-sheet__content--flush {
  padding: 0;
}

.app-bottom-sheet__footer {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 18rpx 28rpx 22rpx;
  border-top: 1rpx solid var(--border-soft);
  background: var(--card);
}

.app-bottom-sheet__stage-close {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  margin-top: 24rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1rpx solid rgba(255, 255, 255, 0.56);
  border-radius: 999rpx;
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--card-shadow);
  transition: transform 130ms ease, opacity 130ms ease;
}

.app-bottom-sheet__stage-close--pressed {
  transform: scale(0.9);
  opacity: 0.85;
}
</style>
