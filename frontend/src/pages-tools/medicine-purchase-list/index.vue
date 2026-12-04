<template>
  <page-shell show-back :back-fallback-url="MEDICINE_CALCULATOR_ROUTE">
    <view class="purchase-page">
      <view class="purchase-header journal-card">
        <view class="washi-strip" />
        <view class="purchase-header__top">
          <view class="purchase-header__copy">
            <text class="purchase-header__title">采购清单</text>
            <text class="purchase-header__desc">按现有库存补足未来指定天数，保存图片可对照货架核对。</text>
          </view>
          <button class="purchase-header__save" :disabled="isSavingImage || exportItems.length === 0" @tap="savePurchaseListImage">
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
        <line-icon name="deco-petal" size="72rpx" />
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
            <view class="purchase-item__image">
              <image
                v-if="getItemImageSrc(item)"
                class="purchase-item__photo"
                :src="getItemImageSrc(item)"
                mode="aspectFill"
                @error="markImageFailed(item.imageUrl, item.updatedAt)"
              />
              <line-icon v-else name="medicine-calculator" size="72rpx" deco />
            </view>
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
import { useThemeStore } from '../../stores/theme'
import type { MedicinePurchasePlanItem } from '../../stores/medicines'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { useVariantImage } from '../../hooks/use-variant-image'

const canvasWidth = 750
const CANVAS_PADDING = 36
const CANVAS_ROW_HEIGHT = 360
const CANVAS_IMAGE_SIZE = 300
const CANVAS_BASE_HEIGHT = 340
const CANVAS_FOOTER = 72

const medicineStore = useMedicineStore()
const themeStore = useThemeStore()
const isSavingImage = ref(false)
const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

const exportItems = computed(() => {
  const needed = medicineStore.purchasePlanItems.filter(item => item.boxesToBuy > 0)
  return needed.length > 0 ? needed : medicineStore.purchasePlanItems
})

const canvasHeight = computed(() => Math.max(
  620,
  CANVAS_BASE_HEIGHT + (exportItems.value.length * CANVAS_ROW_HEIGHT) + CANVAS_FOOTER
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

function getItemImageSrc (item: MedicinePurchasePlanItem) {
  if (!item.imageUrl) return ''
  return getVariantImageSrc(item.imageUrl, item.updatedAt)
}

async function savePurchaseListImage () {
  if (exportItems.value.length === 0 || isSavingImage.value) return

  isSavingImage.value = true

  try {
    await drawPurchaseListImage()
    const { tempFilePath } = await Taro.canvasToTempFilePath({
      canvasId: 'purchaseListCanvas',
      width: canvasWidth,
      height: canvasHeight.value,
      destWidth: canvasWidth * 3,
      destHeight: canvasHeight.value * 3,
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
  const items = exportItems.value
  const now = new Date()
  const generatedAt = `${now.getMonth() + 1}月${now.getDate()}日`
  const totalBoxes = items.reduce((sum, item) => sum + item.boxesToBuy, 0)
  const localImages = await Promise.all(items.map(item => resolveLocalImagePath(item)))
  const chrome = themeStore.chrome

  ctx.setFillStyle(chrome.paper)
  ctx.fillRect(0, 0, canvasWidth, canvasHeight.value)
  ctx.setFillStyle(chrome.primaryBg)
  ctx.fillRect(18, 18, canvasWidth - 36, canvasHeight.value - 36)
  ctx.setFillStyle(chrome.paper)
  ctx.fillRect(28, 28, canvasWidth - 56, canvasHeight.value - 56)

  ctx.setFillStyle(chrome.primary)
  ctx.setFontSize(40)
  ctx.fillText('本次采购清单', CANVAS_PADDING, 86)

  ctx.setFillStyle(chrome.textSecondary)
  ctx.setFontSize(24)
  ctx.fillText(`按现有库存补足未来 ${medicineStore.targetDays} 天 · ${generatedAt}`, CANVAS_PADDING, 126)

  ctx.setFillStyle(chrome.primaryBg)
  ctx.fillRect(CANVAS_PADDING, 152, canvasWidth - (CANVAS_PADDING * 2), 72)
  ctx.setFillStyle(chrome.text)
  ctx.setFontSize(26)
  ctx.fillText(`需采购 ${items.length} 种`, CANVAS_PADDING + 20, 198)
  ctx.fillText(`合计 ${totalBoxes} 盒`, 430, 198)

  let currentY = 250
  for (let index = 0; index < items.length; index += 1) {
    drawRow(ctx, items[index], localImages[index], currentY)
    currentY += CANVAS_ROW_HEIGHT
  }

  ctx.setFillStyle(chrome.muted)
  ctx.setFontSize(22)
  ctx.fillText('用药计算器生成 · 大图方便货架对照，避免买错包装。', CANVAS_PADDING, canvasHeight.value - 40)

  await new Promise<void>(resolve => {
    ctx.draw(false, () => resolve())
  })
}

function drawRow (
  ctx: Taro.CanvasContext,
  item: MedicinePurchasePlanItem,
  localImagePath: string | null,
  y: number
) {
  const chrome = themeStore.chrome
  const rowWidth = canvasWidth - (CANVAS_PADDING * 2)
  const rowHeight = CANVAS_ROW_HEIGHT - 20
  const imageX = CANVAS_PADDING + 14
  const imageY = y + 14
  const textX = imageX + CANVAS_IMAGE_SIZE + 22
  const textMaxWidth = canvasWidth - textX - CANVAS_PADDING - 14

  ctx.setFillStyle(item.boxesToBuy > 0 ? chrome.paperWarm : chrome.bg)
  ctx.fillRect(CANVAS_PADDING, y, rowWidth, rowHeight)

  ctx.setFillStyle(chrome.grayBg)
  ctx.fillRect(imageX, imageY, CANVAS_IMAGE_SIZE, CANVAS_IMAGE_SIZE)

  if (localImagePath) {
    ctx.drawImage(localImagePath, imageX, imageY, CANVAS_IMAGE_SIZE, CANVAS_IMAGE_SIZE)
  } else {
    ctx.setFillStyle(chrome.primary)
    ctx.setFontSize(42)
    ctx.setTextAlign('center')
    ctx.fillText('药', imageX + CANVAS_IMAGE_SIZE / 2, imageY + CANVAS_IMAGE_SIZE / 2 + 14)
    ctx.setTextAlign('left')
  }

  // 右侧文案：药名按宽度换行完整显示，再画买几盒与库存信息
  const nameFontSize = 30
  const nameLineHeight = 38
  ctx.setFillStyle(chrome.text)
  ctx.setFontSize(nameFontSize)
  ctx.setTextAlign('left')
  const nameLines = wrapText(ctx, item.name.trim() || '未命名药品', textMaxWidth, 3, nameFontSize)
  nameLines.forEach((line, index) => {
    ctx.fillText(line, textX, y + 54 + index * nameLineHeight)
  })

  const buyY = Math.min(
    y + 54 + nameLines.length * nameLineHeight + 30,
    y + rowHeight - 120
  )
  ctx.setFillStyle(item.boxesToBuy > 0 ? chrome.primary : chrome.muted)
  ctx.setFontSize(48)
  ctx.fillText(item.boxesToBuy > 0 ? `买 ${item.boxesToBuy} 盒` : '不用补', textX, buyY)

  ctx.setFillStyle(chrome.textSecondary)
  ctx.setFontSize(24)
  const metaLines = [
    `剩 ${formatQuantity(item.estimatedRemainingQuantity)}${item.unitLabel}`,
    `每天 ${formatQuantity(item.dailyConsumptionQuantity)}${item.unitLabel}`,
    `一盒 ${formatQuantity(item.unitsPerBox)}${item.unitLabel}`
  ]
  metaLines.forEach((line, index) => {
    ctx.fillText(line, textX, buyY + 44 + index * 30)
  })
}

async function resolveLocalImagePath (item: MedicinePurchasePlanItem) {
  const src = getItemImageSrc(item)
  if (!src) return null

  try {
    if (isLocalPath(src)) return src
    const downloaded = await Taro.downloadFile({ url: src })
    if (downloaded.statusCode >= 200 && downloaded.statusCode < 300 && downloaded.tempFilePath) {
      return downloaded.tempFilePath
    }
  } catch {
    // 单张失败时画占位，不阻断整张清单。
  }

  return null
}

function isLocalPath (value: string) {
  const lower = value.toLowerCase()
  return lower.startsWith('wxfile://')
    || lower.startsWith('http://tmp/')
    || lower.startsWith('https://tmp/')
    || lower.startsWith('file://')
    || lower.startsWith('/')
}

function wrapText (
  ctx: Taro.CanvasContext,
  value: string,
  maxWidth: number,
  maxLines: number,
  fontSize: number
) {
  const text = value.trim()
  if (!text) return ['']

  const chars = Array.from(text)
  const lines: string[] = []
  let current = ''

  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index]
    const next = current + char
    if (measureTextWidth(ctx, next, fontSize) <= maxWidth || !current) {
      current = next
      continue
    }

    // 当前行已满
    if (lines.length >= maxLines - 1) {
      // 最后一行：塞入剩余并尽量完整，放不下再省略
      const rest = chars.slice(index).join('')
      lines.push(fitWithEllipsis(ctx, current + rest, maxWidth, fontSize))
      current = ''
      break
    }

    lines.push(current)
    current = char
  }

  if (current) {
    if (lines.length >= maxLines) {
      lines[maxLines - 1] = fitWithEllipsis(ctx, lines[maxLines - 1] + current, maxWidth, fontSize)
    } else {
      lines.push(current)
    }
  }

  return lines.length ? lines.slice(0, maxLines) : [text]
}

function fitWithEllipsis (
  ctx: Taro.CanvasContext,
  value: string,
  maxWidth: number,
  fontSize: number
) {
  if (measureTextWidth(ctx, value, fontSize) <= maxWidth) return value

  let text = value
  while (text.length > 1 && measureTextWidth(ctx, `${text}…`, fontSize) > maxWidth) {
    text = text.slice(0, -1)
  }
  return `${text}…`
}

function measureTextWidth (ctx: Taro.CanvasContext, value: string, fontSize: number) {
  try {
    const measured = ctx.measureText?.(value)
    if (measured && typeof measured.width === 'number' && measured.width > 0) {
      return measured.width
    }
  } catch {
    // 部分基础库 measureText 不可用时走估算
  }

  // 中文约等于字号宽，英文/数字略窄
  let width = 0
  for (const char of Array.from(value)) {
    const code = char.codePointAt(0) ?? 0
    width += code <= 0xff ? 0.55 : 1
  }
  return width * fontSize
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
  font-weight: 600;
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
  min-width: 148rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.purchase-header__save[disabled] {
  opacity: 0.62;
  box-shadow: none;
}

.purchase-header__target {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-top: 18rpx;
  padding: 14rpx 18rpx;
  border: 2rpx dashed var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--primary-bg);
}

.purchase-header__target-label {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 500;
}

.purchase-header__target-input {
  width: 100rpx;
  height: 58rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 600;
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
  border: 0;
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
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
  padding: 22rpx 24rpx;
}

.purchase-item--empty {
  opacity: 0.6;
}

.purchase-item__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.purchase-item__image {
  display: flex;
  width: 126rpx;
  height: 126rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 0;
  border-radius: 18rpx;
  background: var(--paper-warm);
}

.purchase-item__photo {
  width: 100%;
  height: 100%;
}

.purchase-item__body {
  flex: 1;
  min-width: 0;
}

.purchase-item__name {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
}

.purchase-item__meta {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
}

.purchase-item__result {
  min-width: 118rpx;
  flex-shrink: 0;
  text-align: right;
}

.purchase-item__boxes {
  display: inline-block;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 38rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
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
