<template>
  <view class="medicine-card-list" :style="{ height: `${height}px` }">
    <scroll-view
      :scroll-y="true"
      :enable-flex="true"
      class="medicine-card-list__scroll"
      :style="{ height: `${height}px` }"
      @scroll="closeMenu"
    >
      <view class="medicine-card-list__content">
        <view
          v-for="medicine in medicines"
          :key="medicine.id"
          :class="['mc-card', 'journal-card', { 'mc-card--low': medicine.isLowStock, 'mc-card--menu-open': openMenuId === medicine.id }]"
        >
          <view class="washi-strip" />

          <view class="mc-card__top">
            <view class="mc-card__name-row">
              <text class="mc-card__name">{{ medicine.name }}</text>
              <text v-if="medicine.isLowStock" class="mc-card__badge">快没了</text>
            </view>
          </view>

          <view class="mc-card__stats">
            <text class="mc-card__stat">剩余 <text class="mc-card__stat-num">{{ formatQuantity(medicine.estimatedRemainingQuantity) }}</text> {{ medicine.unitLabel }}</text>
            <text class="mc-card__stat-divider">|</text>
            <text class="mc-card__stat">还能用 <text class="mc-card__stat-num">{{ formatQuantity(medicine.estimatedDaysRemaining) }}</text> 天</text>
          </view>

          <view class="mc-card__info">
            <text>每天 {{ formatQuantity(medicine.dailyConsumptionQuantity) }}{{ medicine.unitLabel }} · 一盒 {{ formatQuantity(medicine.unitsPerBox) }}{{ medicine.unitLabel }}</text>
            <text v-if="medicine.boxesToBuy > 0" class="mc-card__suggest">建议补 {{ medicine.boxesToBuy }} 盒</text>
          </view>

          <text class="mc-card__updated">{{ getUpdatedText(medicine) }}</text>

          <view class="mc-more">
            <view class="mc-more__trigger" @tap.stop="toggleCardMenu(medicine.id)">
              <line-icon name="menu" size="48rpx" />
            </view>
            <view v-if="openMenuId === medicine.id" class="mc-more__drop" @tap.stop>
              <view class="washi-strip" />
              <view class="mc-more__item" @tap.stop="handleAdjust(medicine)">补药 / 校准</view>
              <view class="mc-more__item" @tap.stop="handleEdit(medicine)">编辑信息</view>
              <view class="mc-more__item mc-more__item--muted" @tap.stop="handleArchive(medicine)">停用药品</view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import LineIcon from '../line-icon/index.vue'
import { formatQuantity } from '../../stores/medicines'
import type { MedicineView } from '../../stores/medicines'

defineProps<{
  medicines: MedicineView[]
  height: number
}>()

const emit = defineEmits<{
  adjust: [medicine: MedicineView]
  edit: [medicine: MedicineView]
  archive: [medicine: MedicineView]
}>()

const openMenuId = ref<string | null>(null)

function toggleCardMenu (medicineId: string) {
  openMenuId.value = openMenuId.value === medicineId ? null : medicineId
}

function closeMenu () {
  openMenuId.value = null
}

function handleAdjust (medicine: MedicineView) {
  closeMenu()
  emit('adjust', medicine)
}

function handleEdit (medicine: MedicineView) {
  closeMenu()
  emit('edit', medicine)
}

function handleArchive (medicine: MedicineView) {
  closeMenu()
  emit('archive', medicine)
}

function getUpdatedText (medicine: MedicineView) {
  const date = new Date(medicine.updatedAt)
  const dateText = Number.isNaN(date.getTime())
    ? '刚刚'
    : `${date.getMonth() + 1}月${date.getDate()}日`
  const userText = medicine.lastUpdatedBy?.nickname ? ` · ${medicine.lastUpdatedBy.nickname}` : ''
  return `最后更新 ${dateText}${userText}`
}
</script>

<style lang="scss">
.medicine-card-list {
  position: relative;
  display: flex;
  overflow: hidden;
  min-height: 0;
  height: 100%;
  flex-direction: column;
}

.medicine-card-list__scroll {
  min-height: 0;
  height: 100%;
  flex: 1;
  overflow: hidden;
}

.medicine-card-list__content {
  padding: 24rpx 0 18rpx;
}

.medicine-card-list .mc-card {
  position: relative;
  overflow: visible;
  margin-bottom: 20rpx;
  padding: 24rpx 28rpx;
}

.medicine-card-list .mc-card--menu-open {
  z-index: 20;
}

.medicine-card-list .mc-card--low {
  border-color: rgba(216, 93, 133, 0.42);
}

.medicine-card-list .mc-card__top,
.medicine-card-list .mc-card__stats,
.medicine-card-list .mc-card__info,
.medicine-card-list .mc-card__updated,
.medicine-card-list .mc-more {
  position: relative;
  z-index: 2;
}

.medicine-card-list .mc-card__name-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding-right: 92rpx;
}

.medicine-card-list .mc-card__name {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.medicine-card-list .mc-card__badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(216, 93, 133, 0.14);
  color: #c45a78;
  font-size: 18rpx;
  font-weight: 800;
}

.medicine-card-list .mc-card__stats {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
  padding: 16rpx 0;
}

.medicine-card-list .mc-card__stat {
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 600;
}

.medicine-card-list .mc-card__stat-num {
  color: var(--primary);
  font-size: 38rpx;
  font-weight: 900;
}

.medicine-card-list .mc-card__stat-divider {
  color: var(--border);
  font-size: 28rpx;
  font-weight: 300;
}

.medicine-card-list .mc-card__info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.medicine-card-list .mc-card__suggest {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 800;
}

.medicine-card-list .mc-card__updated {
  display: block;
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.4;
}

.medicine-card-list .mc-more {
  position: absolute;
  right: 12rpx;
  top: 8rpx;
  display: flex;
  justify-content: flex-end;
  z-index: 12;
}

.medicine-card-list .mc-more__trigger {
  display: flex;
  width: 82rpx;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.medicine-card-list .mc-more__drop {
  position: absolute;
  right: 0;
  top: calc(100% + 10rpx);
  z-index: 30;
  min-width: 220rpx;
  overflow: hidden;
  padding: 22rpx 0 10rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background: linear-gradient(180deg, var(--card) 0%, var(--paper-warm) 100%);
  box-shadow: 5rpx 6rpx 0 var(--sakura-shadow), 0 12rpx 24rpx rgba(74, 46, 58, 0.12);
}

.medicine-card-list .mc-more__item {
  display: flex;
  width: calc(100% - 20rpx);
  min-height: 64rpx;
  align-items: center;
  margin: 6rpx 10rpx;
  padding: 0 22rpx;
  border-radius: 10rpx 22rpx 22rpx 10rpx;
  background: rgba(255, 240, 244, 0.72);
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
  text-align: left;
}

.medicine-card-list .mc-more__item--muted {
  color: var(--text-secondary);
  font-weight: 600;
  background: rgba(255, 255, 255, 0.42);
}
</style>
