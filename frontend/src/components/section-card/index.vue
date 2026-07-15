<template>
  <view class="section-divider">
    <line-icon v-if="showFlower" class="section-divider__flower" name="deco-divider" size="28rpx" />
    <text class="section-divider__title">{{ title }}</text>
    <view class="section-divider__line" />
    <text v-if="extra" class="section-divider__extra">{{ extra }}</text>
    <line-icon v-if="showFlower" class="section-divider__flower section-divider__flower--flip" name="deco-divider" size="28rpx" />
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import LineIcon from '../line-icon/index.vue'

const props = defineProps<{
  title: string
  extra?: string
}>()

const showFlower = computed(() => {
  // 非空标题时才显示花线装饰
  return props.title.length > 0
})
</script>

<style lang="scss">
.section-divider {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 0 32rpx 24rpx;
}

.section-divider__flower {
  flex-shrink: 0;
  opacity: 0.62;
}

.section-divider__flower--flip {
  transform: scaleX(-1);
}

.section-divider__title {
  flex-shrink: 0;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--text);
  font-family: var(--font-body);
}

.section-divider__line {
  flex: 1;
  height: 28rpx;
  border-top: 3rpx dashed rgba(223, 111, 145, 0.28);
  border-radius: 50%;
  opacity: 0.70;
}

.section-divider__extra {
  font-size: 22rpx;
  color: var(--text-muted);
  flex-shrink: 0;
}
</style>
