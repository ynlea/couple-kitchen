<template>
  <view v-if="open" class="app-bottom-sheet__mask" @tap="handleMaskTap" @touchmove.self.stop.prevent="blockBackgroundScroll">
    <view class="app-bottom-sheet journal-card" @tap.stop @touchmove.stop>
      <view class="washi-strip" />

      <view class="app-bottom-sheet__header">
        <view v-if="slots.icon" class="app-bottom-sheet__icon">
          <slot name="icon" />
        </view>
        <line-icon v-else-if="icon" class="app-bottom-sheet__icon" :name="icon" size="44rpx" />
        <view class="app-bottom-sheet__heading">
          <text class="app-bottom-sheet__title">{{ title }}</text>
          <text v-if="description" class="app-bottom-sheet__description">{{ description }}</text>
        </view>
        <button
          class="app-bottom-sheet__close"
          aria-label="关闭"
          :disabled="busy"
          @tap.stop="requestClose"
        >
          <line-icon name="close" size="34rpx" />
        </button>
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
import { useSlots } from 'vue'
import type { IconName } from '../../constants/icons'
import LineIcon from '../line-icon/index.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  icon?: IconName
  busy?: boolean
  closeOnMask?: boolean
}>(), {
  description: '',
  icon: undefined,
  busy: false,
  closeOnMask: true
})

const emit = defineEmits<{
  close: []
}>()

const slots = useSlots()

function requestClose () {
  if (props.busy) return
  emit('close')
}

function handleMaskTap () {
  if (!props.closeOnMask) return
  requestClose()
}

function blockBackgroundScroll () {
  // 遮罩空白区域阻止手势穿透，面板内的 scroll-view 仍可独立滚动。
}
</script>

<style lang="scss">
.app-bottom-sheet__mask {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  align-items: flex-end;
  background: rgba(74, 46, 58, 0.24);
}

.app-bottom-sheet {
  display: flex;
  width: 100%;
  max-height: 82vh;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  border-radius: 28rpx 28rpx 0 0;
  box-sizing: border-box;
}

.app-bottom-sheet__header {
  position: relative;
  z-index: 2;
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  gap: 14rpx;
  padding: 38rpx 30rpx 22rpx;
}

.app-bottom-sheet__icon {
  margin-top: 2rpx;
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
  font-size: 32rpx;
  font-weight: 800;
  line-height: 1.3;
}

.app-bottom-sheet__description {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.app-bottom-sheet__close {
  display: flex;
  width: 60rpx;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 999rpx;
  background: rgba(216, 93, 133, 0.1);
  color: var(--primary);
}

.app-bottom-sheet__close::after {
  border: 0;
}

.app-bottom-sheet__close[disabled] {
  opacity: 0.48;
}

.app-bottom-sheet__body {
  min-height: 0;
  flex: 1;
  box-sizing: border-box;
}

.app-bottom-sheet__content {
  padding: 0 30rpx 28rpx;
  box-sizing: border-box;
}

.app-bottom-sheet__footer {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  padding: 18rpx 30rpx 24rpx;
  border-top: 2rpx solid var(--border);
  background: var(--card);
}
</style>
