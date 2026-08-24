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
          v-for="(medicine, index) in medicines"
          :key="medicine.id"
          :class="[
            'mc-card',
            'journal-card',
            getCardToneClass(medicine),
            {
              'mc-card--low': medicine.isLowStock,
              'mc-card--menu-open': openMenuId === medicine.id,
              // 列表末尾两张卡片菜单向上展开，避免被滚动容器 overflow:hidden 裁剪
              'mc-card--menu-up': openMenuId === medicine.id && index >= medicines.length - 2
            }
          ]"
        >
          <view class="washi-strip" />

          <view class="mc-card__row">
            <view class="mc-card__image">
              <image
                v-if="getImageSrc(medicine)"
                class="mc-card__image-photo"
                :src="getImageSrc(medicine)"
                mode="aspectFill"
                @error="markImageFailed(medicine.imageUrl, medicine.updatedAt)"
                @tap="previewImage(medicine)"
              />
              <line-icon v-else name="medicine-calculator" size="86rpx" deco />
            </view>

            <view class="mc-card__body">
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
                <text class="mc-card__meta">每天 {{ formatQuantity(medicine.dailyConsumptionQuantity) }}{{ medicine.unitLabel }} · 一盒 {{ formatQuantity(medicine.unitsPerBox) }}{{ medicine.unitLabel }}</text>
                <text v-if="medicine.boxesToBuy > 0" class="mc-card__suggest">建议补 {{ medicine.boxesToBuy }} 盒</text>
              </view>

              <text class="mc-card__updated">{{ getUpdatedText(medicine) }}</text>
            </view>
          </view>

          <view class="mc-more">
            <view class="mc-more__trigger" @tap.stop="toggleCardMenu(medicine.id)">
              <line-icon name="menu" size="48rpx" />
            </view>
            <view v-if="openMenuId === medicine.id" class="mc-more__drop" @tap.stop>
              <view class="washi-strip" />
              <view class="mc-more__item" @tap.stop="handleRefill(medicine)">补药入库</view>
<view class="mc-more__item" @tap.stop="handleCalibrate(medicine)">校准库存</view>
              <view class="mc-more__item" @tap.stop="handleMissedDose(medicine)">漏药登记</view>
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
import Taro from '@tarojs/taro'
import LineIcon from '../line-icon/index.vue'
import { formatQuantity } from '../../stores/medicines'
import type { MedicineView } from '../../stores/medicines'
import { useVariantImage } from '../../hooks/use-variant-image'
import { getDisplayImageUrl } from '../../utils/image-url'

const CARD_TONE_COUNT = 4

const props = defineProps<{
  medicines: MedicineView[]
  height: number
}>()

const emit = defineEmits<{
  refill: [medicine: MedicineView]
  calibrate: [medicine: MedicineView]
  missedDose: [medicine: MedicineView]
  edit: [medicine: MedicineView]
  archive: [medicine: MedicineView]
}>()

const openMenuId = ref<string | null>(null)
const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

function toggleCardMenu (medicineId: string) {
  openMenuId.value = openMenuId.value === medicineId ? null : medicineId
}

function closeMenu () {
  openMenuId.value = null
}

function getImageSrc (medicine: MedicineView) {
  if (!medicine.imageUrl) return ''
  return getVariantImageSrc(medicine.imageUrl, medicine.updatedAt)
}

function previewImage (medicine: MedicineView) {
  if (!medicine.imageUrl) return
  // 预览直接用原图：display 变体仅新上传图片才有，历史图片的变体地址会 404 且
  // previewImage 没有 @error 回退路径；原图必然存在且画质最高。
  const current = getDisplayImageUrl(medicine.imageUrl, medicine.updatedAt)
  if (!current) return
  const urls = props.medicines
    .map(item => item.imageUrl ? getDisplayImageUrl(item.imageUrl, item.updatedAt) : '')
    .filter(Boolean)
  Taro.previewImage({ current, urls })
}

function handleRefill (medicine: MedicineView) {
  closeMenu()
  emit('refill', medicine)
}

function handleCalibrate (medicine: MedicineView) {
  closeMenu()
  emit('calibrate', medicine)
}

function handleMissedDose (medicine: MedicineView) {
  closeMenu()
  emit('missedDose', medicine)
}

function handleEdit (medicine: MedicineView) {
  closeMenu()
  emit('edit', medicine)
}

function handleArchive (medicine: MedicineView) {
  closeMenu()
  emit('archive', medicine)
}

function getCardToneClass (medicine: MedicineView) {
  return `mc-card--tone-${getStableIndex(medicine.id || medicine.name, CARD_TONE_COUNT)}`
}

function getStableIndex (value: string, modulo: number) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash * 31) + value.charCodeAt(index)) % modulo
  }
  return hash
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
  padding: 20rpx 22rpx 20rpx 18rpx;
}

.medicine-card-list .mc-card--menu-open {
  z-index: 20;
}

.medicine-card-list .mc-card--low {
  border-color: var(--border-strong);
}

.medicine-card-list .mc-card__row,
.medicine-card-list .mc-more {
  position: relative;
  z-index: 2;
}

.medicine-card-list .mc-card__row {
  display: flex;
  min-width: 0;
  align-items: stretch;
  gap: 22rpx;
}

.medicine-card-list .mc-card__image {
  position: relative;
  display: flex;
  width: 152rpx;
  min-height: 168rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2rpx solid var(--border);
  border-radius: 14rpx 30rpx 30rpx 14rpx;
  background:
    radial-gradient(circle at 24% 20%, rgba(255, 255, 255, 0.72), transparent 34%),
    linear-gradient(135deg, var(--primary-bg) 0%, var(--paper-warm) 100%);
  box-shadow: inset 0 0 0 6rpx rgba(255, 255, 255, 0.34), 3rpx 3rpx 0 var(--brand-shadow);
}

.medicine-card-list .mc-card__image::after {
  content: '';
  position: absolute;
  right: -24rpx;
  bottom: -28rpx;
  width: 86rpx;
  height: 86rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.42);
}

.medicine-card-list .mc-card__image :deep(.line-icon) {
  position: relative;
  z-index: 2;
}

.medicine-card-list .mc-card__image-photo {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  border-radius: 10rpx 26rpx 26rpx 10rpx;
}

.medicine-card-list .mc-card--tone-1 .mc-card__image {
  background:
    radial-gradient(circle at 24% 20%, rgba(255, 255, 255, 0.72), transparent 34%),
    linear-gradient(135deg, var(--accent-bg) 0%, var(--paper-warm) 100%);
}

.medicine-card-list .mc-card--tone-2 .mc-card__image {
  background:
    radial-gradient(circle at 24% 20%, rgba(255, 255, 255, 0.72), transparent 34%),
    linear-gradient(135deg, var(--paper-warm) 0%, var(--primary-bg) 100%);
}

.medicine-card-list .mc-card--tone-3 .mc-card__image {
  background:
    radial-gradient(circle at 24% 20%, rgba(255, 255, 255, 0.72), transparent 34%),
    linear-gradient(135deg, var(--primary-bg) 0%, var(--paper-warm) 100%);
}

.medicine-card-list .mc-card__body {
  min-width: 0;
  flex: 1;
  padding: 2rpx 78rpx 0 0;
}

.medicine-card-list .mc-card__name-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
}

.medicine-card-list .mc-card__name {
  display: block;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.medicine-card-list .mc-card__badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 18rpx;
  font-weight: 800;
}

.medicine-card-list .mc-card__stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16rpx;
  row-gap: 2rpx;
  margin-top: 12rpx;
  padding: 10rpx 0 12rpx;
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
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.medicine-card-list .mc-card__meta {
  min-width: 0;
  flex: 1;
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
  box-shadow: 5rpx 6rpx 0 var(--brand-shadow), 0 12rpx 24rpx var(--ink-shadow);
}

.medicine-card-list .mc-card--menu-up .mc-more__drop {
  top: auto;
  bottom: calc(100% - 30rpx);
}

.medicine-card-list .mc-more__item {
  display: flex;
  width: calc(100% - 20rpx);
  min-height: 64rpx;
  align-items: center;
  margin: 6rpx 10rpx;
  padding: 0 22rpx;
  border-radius: 10rpx 22rpx 22rpx 10rpx;
  background: var(--primary-bg);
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
