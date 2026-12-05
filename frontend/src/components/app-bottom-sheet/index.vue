<template>
  <view v-if="open" class="app-bottom-sheet__mask" @tap="handleMaskTap" @touchmove.self.stop.prevent="blockBackgroundScroll">
    <!--
      面板上不要绑 @touchmove：微信里祖先节点的 touchmove 会抢走 scroll-view 的手势。
      遮罩那层的 @touchmove.self 已经足够挡住空白区的穿透。
    -->
    <view class="app-bottom-sheet" :style="panelStyle" @tap.stop>
      <view class="app-bottom-sheet__head-shell">
        <view class="app-bottom-sheet__handle" />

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
        :scroll-y="true"
        :enable-flex="true"
      >
        <view class="app-bottom-sheet__content">
          <slot />
        </view>
      </scroll-view>

      <view v-if="slots.footer" class="app-bottom-sheet__footer">
        <slot name="footer" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'
import type { IconName } from '../../constants/icons'
import LineIcon from '../line-icon/index.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  icon?: IconName
  busy?: boolean
  closeOnMask?: boolean
  height?: string
}>(), {
  description: '',
  icon: undefined,
  busy: false,
  closeOnMask: true,
  height: '80vh'
})

const emit = defineEmits<{
  close: []
}>()

const slots = useSlots()
const panelStyle = computed(() => ({
  height: props.height
}))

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
</script>

<style lang="scss">
.app-bottom-sheet__mask {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  align-items: flex-end;
  background: var(--overlay);
  backdrop-filter: blur(8rpx);
  -webkit-backdrop-filter: blur(8rpx);
  animation: sheet-fade-in 180ms ease-out;
}

.app-bottom-sheet {
  display: flex;
  width: 100%;
  /* 面板给定确定高度，让内部 scroll-view 靠 flex: 1 撑开并保持流畅滚动 */
  height: 80vh;
  max-height: 88vh;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom);
  border-top: 1rpx solid var(--border);
  border-radius: 38rpx 38rpx 0 0;
  background: var(--card);
  box-shadow: var(--shadow-lg);
  box-sizing: border-box;
  animation: sheet-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1);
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
  opacity: 0.65;
}

.app-bottom-sheet__header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 28rpx 20rpx;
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

.app-bottom-sheet__close::after {
  border: 0;
}

.app-bottom-sheet__close[disabled] {
  opacity: 0.48;
}

.app-bottom-sheet__body {
  height: 0;
  min-height: 0;
  flex: 1;
  background: var(--card);
  box-sizing: border-box;
}

.app-bottom-sheet__content {
  padding: 22rpx 28rpx 28rpx;
  box-sizing: border-box;
}

.app-bottom-sheet__footer {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 18rpx 28rpx 22rpx;
  border-top: 1rpx solid var(--border-soft);
  background: var(--card);
}
</style>
