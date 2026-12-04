<template>
  <view v-if="open" class="app-bottom-sheet__mask" @tap="handleMaskTap" @touchmove.self.stop.prevent="blockBackgroundScroll">
    <!--
      面板上不要绑 @touchmove：微信里祖先节点的 touchmove 会抢走 scroll-view 的手势。
      遮罩那层的 @touchmove.self 已经足够挡住空白区的穿透。
    -->
    <view class="app-bottom-sheet journal-card" @tap.stop>
      <view class="app-bottom-sheet__handle" />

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
  animation: sheet-fade-in 180ms ease-out;
}

.app-bottom-sheet {
  display: flex;
  width: 100%;
  /* 面板给定高度而不是只有 max-height：里面的 scroll-view 靠 flex: 1 撑高，
     没有确定高度时它会按内容展开再被裁掉，表现就是「滑不动」。 */
  height: 82vh;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  border: 0;
  border-radius: 32rpx 32rpx 0 0;
  box-shadow: var(--shadow-lg);
  box-sizing: border-box;
  animation: sheet-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.app-bottom-sheet__handle {
  width: 68rpx;
  height: 8rpx;
  flex-shrink: 0;
  margin: 18rpx auto 0;
  border-radius: 999rpx;
  background: var(--border);
}

.app-bottom-sheet__header {
  position: relative;
  z-index: 2;
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  gap: 14rpx;
  padding: 24rpx 32rpx 22rpx;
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
  font-weight: 600;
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
  width: 58rpx;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 999rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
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
  padding: 18rpx 32rpx 24rpx;
  border-top: 1rpx solid var(--border-soft);
  background: var(--card);
}
</style>
