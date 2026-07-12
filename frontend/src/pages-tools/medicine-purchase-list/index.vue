<template>
  <page-shell show-back :back-fallback-url="MEDICINE_CALCULATOR_ROUTE">
    <view class="purchase-page">
      <view class="purchase-header journal-card">
        <view class="washi-strip" />
        <view class="purchase-header__top">
          <view class="purchase-header__copy">
            <text class="purchase-header__title">采购清单</text>
            <text class="purchase-header__desc">按现有库存补足未来指定天数。</text>
          </view>
          <button class="purchase-header__save" :disabled="isSavingImage" @tap="savePurchaseListImage">
            {{ isSavingImage ? '生成中…' : '保存图片' }}
          </button>
        </view>

        <view class="purchase-header__target">
          <text class="purchase-header__target-label">备几天</text>
          <input
            class="purchase-header__target-input"
            type="number"
            :value="String(medicineStore.targetDays)"
            @input="handleTargetDaysInput"
          />
          <text class="purchase-header__target-unit">天</text>
        </view>

        <view class="purchase-header__summary">
          <text>需采购 {{ medicineStore.purchasePlanSummary.purchaseNeeded }} 种</text>
          <text>合计 {{ medicineStore.purchasePlanSummary.totalBoxes }} 盒</text>
        </view>
      </view>

      <view v-if="medicineStore.isLoading && medicineStore.purchasePlanItems.length === 0" class="purchase-empty journal-card">
        <line-icon name="medicine-calculator" size="72rpx" />
        <text>正在同步用药清单…</text>
      </view>

      <view v-else-if="medicineStore.lastError && medicineStore.purchasePlanItems.length === 0" class="purchase-empty journal-card">
        <line-icon name="info" size="72rpx" />
        <text>{{ medicineStore.lastError }}</text>
        <button class="purchase-empty__action" @tap="loadMedicines">重试</button>
      </view>

      <view v-else-if="medicineStore.purchasePlanItems.length === 0" class="purchase-empty journal-card">
        <line-icon name="sakura-petal" size="72rpx" />
        <text>暂无药品，先添加药品后再生成采购清单。</text>
      </view>

      <view v-else class="purchase-list">
        <view
          v-for="item in medicineStore.purchasePlanItems"
          :key="item.id"
          :class="['purchase-item', 'journal-card', { 'purchase-item--empty': item.boxesToBuy === 0 }]"
        >
          <view class="washi-strip" />
          <view class="purchase-item__row">
            <view class="purchase-item__body">
              <text class="purchase-item__name">{{ item.name }}</text>
              <text class="purchase-item__meta">
                剩 {{ formatQuantity(item.estimatedRemainingQuantity) }} {{ item.unitLabel }} ·
                每天 {{ formatQuantity(item.dailyConsumptionQuantity) }} {{ item.unitLabel }} ·
                一盒 {{ formatQuantity(item.unitsPerBox) }} {{ item.unitLabel }}
              </text>
            </view>
            <view class="purchase-item__result">
              <text :class="['purchase-item__boxes', { 'purchase-item__boxes--zero': item.boxesToBuy === 0 }]">
                {{ item.boxesToBuy > 0 ? `${item.boxesToBuy}盒` : '不用补' }}
              </text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <canvas
      canvas-id="purchaseListCanvas"
      class="purchase-canvas"
      :style="{ width: `${canvasWidth}px`, height: `${canvasHeight}px` }"
    />
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { MEDICINE_CALCULATOR_ROUTE } from '../../constants/navigation'
import { formatQuantity, useMedicineStore } from '../../stores/medicines'
import type { MedicinePurchasePlanItem } from '../../stores/medicines'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const canvasWidth = 750
const CANVAS_PADDING = 48
const CANVAS_ROW_HEIGHT = 112
const CANVAS_BASE_HEIGHT = 430

const medicineStore = useMedicineStore()
const isSavingImage = ref(false)

const canvasHeight = computed(() => Math.max(
  620,
  CANVAS_BASE_HEIGHT + (medicineStore.purchasePlanItems.length * CANVAS_ROW_HEIGHT)
))

useDidShow(() => {
  void loadMedicines()
})

async function loadMedicines () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    await medicineStore.loadMedicines()
  } catch {
    return
  }
}

function handleTargetDaysInput (event: { detail: { value: string } }) {
  medicineStore.setTargetDays(Number(event.detail.value))
}

async function savePurchaseListImage () {
  if (medicineStore.purchasePlanItems.length === 0 || isSavingImage.value) return

  isSavingImage.value = true

  try {
    await drawPurchaseListImage()
    const { tempFilePath } = await Taro.canvasToTempFilePath({
      canvasId: 'purchaseListCanvas',
      width: canvasWidth,
      height: canvasHeight.value,
      destWidth: canvasWidth * 2,
      destHeight: canvasHeight.value * 2,
      fileType: 'png'
    })
    await Taro.saveImageToPhotosAlbum({ filePath: tempFilePath })
    Taro.showToast({ title: '采购清单已保存', icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '保存图片失败',
      icon: 'none'
    })
  } finally {
    isSavingImage.value = false
  }
}

async function drawPurchaseListImage () {
  const ctx = Taro.createCanvasContext('purchaseListCanvas')
  const now = new Date()
  const generatedAt = `${now.getMonth() + 1}月${now.getDate()}日`

  ctx.setFillStyle('#fefaf7')
  ctx.fillRect(0, 0, canvasWidth, canvasHeight.value)
  ctx.setFillStyle('#fff0f4')
  ctx.fillRect(24, 24, canvasWidth - 48, canvasHeight.value - 48)
  ctx.setFillStyle('#fefaf7')
  ctx.fillRect(34, 34, canvasWidth - 68, canvasHeight.value - 68)

  ctx.setFillStyle('#df6f91')
  ctx.setFontSize(42)
  ctx.fillText('本次采购清单', CANVAS_PADDING, 94)

  ctx.setFillStyle('#8b6b73')
  ctx.setFontSize(24)
  ctx.fillText(`按现有库存补足未来 ${medicineStore.targetDays} 天 · ${generatedAt}`, CANVAS_PADDING, 136)

  ctx.setFillStyle('#fff0f4')
  ctx.fillRect(CANVAS_PADDING, 170, canvasWidth - (CANVAS_PADDING * 2), 82)
  ctx.setFillStyle('#4c2d38')
  ctx.setFontSize(26)
  ctx.fillText(`需采购 ${medicineStore.purchasePlanSummary.purchaseNeeded} 种`, CANVAS_PADDING + 24, 222)
  ctx.fillText(`合计 ${medicineStore.purchasePlanSummary.totalBoxes} 盒`, 420, 222)

  let currentY = 300
  for (const item of medicineStore.purchasePlanItems) {
    drawRow(ctx, item, currentY)
    currentY += CANVAS_ROW_HEIGHT
  }

  ctx.setFillStyle('#bca4aa')
  ctx.setFontSize(22)
  ctx.fillText('用药计算器生成，仅用于家庭库存和采购记录。', CANVAS_PADDING, canvasHeight.value - 54)

  await new Promise<void>(resolve => {
    ctx.draw(false, () => resolve())
  })
}

function drawRow (ctx: Taro.CanvasContext, item: MedicinePurchasePlanItem, y: number) {
  ctx.setFillStyle(item.boxesToBuy > 0 ? '#fdf5ee' : '#faf5f2')
  ctx.fillRect(CANVAS_PADDING, y, canvasWidth - (CANVAS_PADDING * 2), 88)

  ctx.setFillStyle('#4c2d38')
  ctx.setFontSize(30)
  ctx.fillText(truncateText(item.name, 12), CANVAS_PADDING + 22, y + 36)

  ctx.setFillStyle('#8b6b73')
  ctx.setFontSize(22)
  const meta = `剩 ${formatQuantity(item.estimatedRemainingQuantity)} ${item.unitLabel} / 每天 ${formatQuantity(item.dailyConsumptionQuantity)} ${item.unitLabel} / 一盒 ${formatQuantity(item.unitsPerBox)} ${item.unitLabel}`
  ctx.fillText(truncateText(meta, 28), CANVAS_PADDING + 22, y + 68)

  ctx.setFillStyle(item.boxesToBuy > 0 ? '#df6f91' : '#bca4aa')
  ctx.setFontSize(34)
  ctx.setTextAlign('right')
  ctx.fillText(item.boxesToBuy > 0 ? `${item.boxesToBuy} 盒` : '不用补', canvasWidth - CANVAS_PADDING - 22, y + 52)
  ctx.setTextAlign('left')
}

function truncateText (value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}...` : value
}
</script>

<style lang="scss">
.purchase-page {
  padding: 28rpx 32rpx 56rpx;
}

.purchase-header {
  position: relative;
  overflow: hidden;
  padding: 28rpx;
}

.purchase-header__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
}

.purchase-header__copy {
  flex: 1;
  min-width: 0;
}

.purchase-header__title {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.purchase-header__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.purchase-header__save {
  display: flex;
  min-width: 144rpx;
  height: 62rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--primary);
  color: #fff;
  font-size: 23rpx;
  font-weight: 800;
  font-family: var(--font-body);
  box-shadow: 3rpx 3rpx 0 var(--sakura-shadow);
}

.purchase-header__save[disabled] {
  opacity: 0.68;
}

.purchase-header__target {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-top: 18rpx;
  padding: 14rpx 18rpx;
  border: 2rpx dashed var(--border);
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  background: var(--primary-bg);
}

.purchase-header__target-label {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.purchase-header__target-input {
  width: 100rpx;
  height: 58rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx;
  background: var(--paper-warm);
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 800;
  text-align: center;
}

.purchase-header__target-unit {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.purchase-header__summary {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.purchase-empty {
  display: flex;
  min-height: 320rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  margin-top: 24rpx;
  padding: 50rpx 32rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  text-align: center;
}

.purchase-empty__action {
  padding: 14rpx 28rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx;
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
}

.purchase-list {
  margin-top: 24rpx;
}

.purchase-item {
  position: relative;
  overflow: hidden;
  margin-bottom: 18rpx;
  padding: 24rpx 28rpx;
}

.purchase-item--empty {
  opacity: 0.6;
}

.purchase-item__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.purchase-item__body {
  flex: 1;
  min-width: 0;
}

.purchase-item__name {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 800;
}

.purchase-item__meta {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.purchase-item__result {
  min-width: 118rpx;
  flex-shrink: 0;
  text-align: right;
}

.purchase-item__boxes {
  display: inline-block;
  color: var(--primary);
  font-size: 36rpx;
  font-weight: 900;
  line-height: 1.1;
  white-space: nowrap;
}

.purchase-item__boxes--zero {
  color: var(--text-secondary);
  font-size: 30rpx;
}

.purchase-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
  z-index: -1;
  opacity: 0;
  pointer-events: none;
}
</style>
