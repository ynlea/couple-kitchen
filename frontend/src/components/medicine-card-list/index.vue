<template>
  <view class="medicine-card-list">
    <view
      v-for="(medicine, index) in medicines"
      :key="medicine.id"
      :class="[
        'mc-card',
        'journal-card',
        getCardToneClass(medicine, index),
        { 'mc-card--low': medicine.isLowStock }
      ]"
    >
      <view class="washi-strip" />

      <view class="mc-card__main" @tap="handleEdit(medicine)">
        <view class="mc-card__image" @tap.stop="medicine.imageUrl ? previewImage(medicine) : handleEdit(medicine)">
          <image
            v-if="getImageSrc(medicine)"
            class="mc-card__image-photo"
            :src="getImageSrc(medicine)"
            mode="aspectFill"
            @error="markImageFailed(medicine.imageUrl, medicine.updatedAt)"
          />
          <line-icon v-else name="medicine-calculator" size="78rpx" deco />
        </view>

        <view class="mc-card__body">
          <view class="mc-card__head">
            <text class="mc-card__name">{{ medicine.name }}</text>
            <text :class="['mc-card__badge', `mc-card__badge--${getStockLevel(medicine)}`]">
              {{ getStockBadgeText(medicine) }}
            </text>
          </view>

          <view class="mc-card__stats">
            <view class="mc-card__stat-item">
              <text class="mc-card__stat-label">剩余</text>
              <text class="mc-card__stat-num">{{ formatQuantity(medicine.estimatedRemainingQuantity) }}</text>
              <text class="mc-card__stat-unit">{{ medicine.unitLabel }}</text>
            </view>
            <text class="mc-card__stat-sep">·</text>
            <view class="mc-card__stat-item">
              <text class="mc-card__stat-label">约可用</text>
              <text :class="['mc-card__stat-num', { 'mc-card__stat-num--alert': medicine.isLowStock }]">
                {{ formatQuantity(medicine.estimatedDaysRemaining) }}
              </text>
              <text class="mc-card__stat-unit">天</text>
            </view>
          </view>

          <!-- 余量进度条：按当前备药目标天数直观展示库存健康度 -->
          <view class="mc-progress">
            <view
              :class="['mc-progress__fill', `mc-progress__fill--${getStockLevel(medicine)}`]"
              :style="{ width: `${getProgressPercent(medicine)}%` }"
            />
          </view>

          <view class="mc-card__foot-meta">
            <text class="mc-card__meta">
              日耗 {{ formatQuantity(medicine.dailyConsumptionQuantity) }}{{ medicine.unitLabel }} · {{ formatQuantity(medicine.unitsPerBox) }}{{ medicine.unitLabel }}/盒
            </text>
            <text v-if="medicine.boxesToBuy > 0" class="mc-card__suggest">需补 {{ medicine.boxesToBuy }} 盒</text>
          </view>
        </view>
      </view>

      <view class="mc-card__actions">
        <button class="mc-act-btn mc-act-btn--primary" @tap.stop="handleRefill(medicine)">补药</button>
        <button class="mc-act-btn" @tap.stop="handleMissedDose(medicine)">漏服</button>
        <button class="mc-act-btn" @tap.stop="handleCalibrate(medicine)">校准</button>
        <button class="mc-act-btn mc-act-btn--ghost" @tap.stop="handleEdit(medicine)">编辑</button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import LineIcon from '../line-icon/index.vue'
import { formatQuantity } from '../../stores/medicines'
import type { MedicineView } from '../../stores/medicines'
import { useVariantImage } from '../../hooks/use-variant-image'
import { triggerLightHaptic } from '../../utils/haptics'
import { getDisplayImageUrl } from '../../utils/image-url'

const CARD_TONE_COUNT = 4

const props = withDefaults(defineProps<{
  medicines: MedicineView[]
  targetDays?: number
}>(), {
  targetDays: 30
})

const emit = defineEmits<{
  refill: [medicine: MedicineView]
  calibrate: [medicine: MedicineView]
  missedDose: [medicine: MedicineView]
  edit: [medicine: MedicineView]
}>()

const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

function getImageSrc (medicine: MedicineView) {
  if (!medicine.imageUrl) return ''
  return getVariantImageSrc(medicine.imageUrl, medicine.updatedAt)
}

function previewImage (medicine: MedicineView) {
  if (!medicine.imageUrl) return
  triggerLightHaptic()
  const current = getDisplayImageUrl(medicine.imageUrl, medicine.updatedAt)
  if (!current) return
  const urls = props.medicines
    .map(item => item.imageUrl ? getDisplayImageUrl(item.imageUrl, item.updatedAt) : '')
    .filter(Boolean)
  Taro.previewImage({ current, urls })
}

function getStockLevel (medicine: MedicineView): 'empty' | 'low' | 'warn' | 'ok' {
  if (medicine.estimatedRemainingQuantity <= 0 || medicine.estimatedDaysRemaining <= 0) return 'empty'
  if (medicine.isLowStock || medicine.estimatedDaysRemaining <= 7) return 'low'
  if (medicine.estimatedDaysRemaining <= 14) return 'warn'
  return 'ok'
}

function getStockBadgeText (medicine: MedicineView) {
  const level = getStockLevel(medicine)
  if (level === 'empty') return '已用完'
  if (level === 'low') return '快没了'
  if (level === 'warn') return '余量偏低'
  return '充足'
}

function getProgressPercent (medicine: MedicineView) {
  if (medicine.estimatedDaysRemaining <= 0) return 0
  const base = Math.max(props.targetDays || 30, 14)
  return Math.min(100, Math.max(8, Math.round((medicine.estimatedDaysRemaining / base) * 100)))
}

function handleRefill (medicine: MedicineView) {
  triggerLightHaptic()
  emit('refill', medicine)
}

function handleCalibrate (medicine: MedicineView) {
  triggerLightHaptic()
  emit('calibrate', medicine)
}

function handleMissedDose (medicine: MedicineView) {
  triggerLightHaptic()
  emit('missedDose', medicine)
}

function handleEdit (medicine: MedicineView) {
  triggerLightHaptic()
  emit('edit', medicine)
}

function getCardToneClass (medicine: MedicineView, fallbackIndex: number) {
  const key = medicine.id || medicine.name || String(fallbackIndex)
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = ((hash * 31) + key.charCodeAt(i)) % CARD_TONE_COUNT
  }
  return `mc-card--tone-${hash}`
}
</script>

<style lang="scss">
.medicine-card-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.mc-card {
  position: relative;
  overflow: hidden;
  padding: 22rpx 22rpx 18rpx;
}

.mc-card--low {
  border-color: var(--border-strong);
}

.mc-card__main {
  position: relative;
  z-index: 2;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 20rpx;
}

.mc-card__image {
  position: relative;
  display: flex;
  width: 136rpx;
  height: 136rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow-sm);
}

.mc-card--tone-1 .mc-card__image {
  background: linear-gradient(135deg, var(--accent-bg) 0%, var(--paper-warm) 100%);
}

.mc-card--tone-2 .mc-card__image {
  background: linear-gradient(135deg, var(--paper-warm) 0%, var(--primary-bg) 100%);
}

.mc-card__image-photo {
  width: 100%;
  height: 100%;
}

.mc-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.mc-card__head {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.mc-card__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-card__badge {
  display: inline-flex;
  height: 36rpx;
  flex-shrink: 0;
  align-items: center;
  padding: 0 14rpx;
  border-radius: var(--radius-pill);
  font-size: 19rpx;
  font-weight: 600;
}

.mc-card__badge--empty,
.mc-card__badge--low {
  background: var(--danger-bg);
  color: var(--danger);
}

.mc-card__badge--warn {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.mc-card__badge--ok {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.mc-card__stats {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10rpx;
}

.mc-card__stat-item {
  display: inline-flex;
  align-items: baseline;
  gap: 4rpx;
}

.mc-card__stat-label,
.mc-card__stat-unit {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.mc-card__stat-num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.mc-card__stat-num--alert {
  color: var(--danger);
}

.mc-card__stat-sep {
  color: var(--border-strong);
  font-size: 22rpx;
}

.mc-progress {
  width: 100%;
  height: 10rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--paper-warm);
}

.mc-progress__fill {
  height: 100%;
  border-radius: 999rpx;
  transition: width 220ms ease;
}

.mc-progress__fill--empty,
.mc-progress__fill--low {
  background: var(--danger);
}

.mc-progress__fill--warn {
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
}

.mc-progress__fill--ok {
  background: var(--accent);
}

.mc-card__foot-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.mc-card__meta {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-card__suggest {
  flex-shrink: 0;
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 700;
}

/* 卡片底部直出快捷操作行 */
.mc-card__actions {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.mc-act-btn {
  display: flex;
  height: 58rpx;
  width: 100%;
  align-items: center;
  justify-content: center;
  padding: 0 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  box-sizing: border-box;
}

.mc-act-btn::after {
  border: 0;
}

.mc-act-btn--primary {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.mc-act-btn--ghost {
  background: var(--card);
  color: var(--text-tertiary);
  font-weight: 500;
}
</style>
