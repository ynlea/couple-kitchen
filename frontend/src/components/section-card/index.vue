<template>
  <view class="section-divider">
    <text class="section-divider__title">{{ title }}</text>
    <view class="section-divider__line" />
    <text v-if="extra" class="section-divider__extra">{{ extra }}</text>
  </view>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  extra?: string
}>()
</script>

<style lang="scss">
.section-divider {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 0 32rpx 24rpx;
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
  height: 3rpx;
  background: var(--border);
}

.section-divider__extra {
  font-size: 22rpx;
  color: var(--text-muted);
}
</style>
