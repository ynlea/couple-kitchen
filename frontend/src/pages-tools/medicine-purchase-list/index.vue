<template>
  <page-shell show-back back-title="采购清单" :back-fallback-url="MEDICINE_CALCULATOR_ROUTE">
    <view class="purchase-page">
      <!-- 顶部规划与快捷天数卡 -->
      <view class="purchase-header journal-card">
        <view class="washi-strip" />
        <view class="purchase-header__orb purchase-header__orb--a" />
        <view class="purchase-header__orb purchase-header__orb--b" />

        <view class="purchase-header__top">
          <view class="purchase-header__copy">
            <text class="purchase-header__title">备药采购清单</text>
            <text class="purchase-header__desc">选好备药天数对照货架采购，买完可直接点入库</text>
          </view>
          <button
            class="purchase-header__save"
            hover-class="purchase-header__save--pressed"
            :disabled="isSavingImage || exportItems.length === 0"
            @tap="savePurchaseListImage"
          >
            {{ isSavingImage ? '生成中…' : '保存清单图' }}
          </button>
        </view>

        <!-- 快捷备药天数 + 自定义步进 -->
        <view class="purchase-target">
          <view class="purchase-target__head">
            <text class="purchase-target__label">计划备药天数</text>
            <view class="purchase-stepper">
              <button
                class="purchase-stepper__btn"
                hover-class="purchase-stepper__btn--pressed"
                aria-label="减少天数"
                @tap="stepTargetDays(-1)"
              >
                −
              </button>
              <input
                class="purchase-stepper__input"
                type="number"
                :value="targetDaysDraft"
                @input="handleTargetDaysInput"
                @blur="commitTargetDaysDraft"
              />
              <text class="purchase-stepper__unit">天</text>
              <button
                class="purchase-stepper__btn"
                hover-class="purchase-stepper__btn--pressed"
                aria-label="增加天数"
                @tap="stepTargetDays(1)"
              >
                +
              </button>
            </view>
          </view>

          <view class="purchase-presets">
            <button
              v-for="days in TARGET_DAY_PRESETS"
              :key="days"
              class="purchase-preset"
              :class="{ 'purchase-preset--active': medicineStore.targetDays === days }"
              hover-class="purchase-preset--pressed"
              @tap="selectTargetDaysPreset(days)"
            >
              {{ days }}天
            </button>
          </view>
        </view>

        <!-- 采购汇总 + 一键全部入库 -->
        <view class="purchase-summary">
          <view class="purchase-summary__stats">
            <view class="purchase-summary__stat">
              <text class="purchase-summary__num">{{ medicineStore.purchasePlanSummary.purchaseNeeded }}</text>
              <text class="purchase-summary__text">种需补货</text>
            </view>
            <view class="purchase-summary__divider" />
            <view class="purchase-summary__stat">
              <text class="purchase-summary__num purchase-summary__num--accent">
                {{ medicineStore.purchasePlanSummary.totalBoxes }}
              </text>
              <text class="purchase-summary__text">盒合计建议</text>
            </view>
          </view>

          <button
            v-if="purchaseNeededItems.length > 0"
            class="purchase-summary__batch"
            hover-class="purchase-summary__batch--pressed"
            :disabled="isRestocking"
            @tap="confirmBatchRestock"
          >
            {{ isBatchRestocking ? '入库中…' : '一键全部入库' }}
          </button>
          <view v-else-if="medicineStore.purchasePlanItems.length > 0" class="purchase-summary__done">
            <line-icon name="check-done" size="26rpx" />
            <text>库存已充足</text>
          </view>
        </view>
      </view>

      <!-- 状态态 -->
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

      <!-- 采购明细列表 -->
      <view v-else class="purchase-list">
        <view
          v-for="item in medicineStore.purchasePlanItems"
          :key="item.id"
          :class="['purchase-item', 'journal-card', { 'purchase-item--enough': item.boxesToBuy === 0 }]"
        >
          <view class="washi-strip" />
          <view class="purchase-item__row">
            <view
              class="purchase-item__image"
              @tap="previewItemImage(item)"
            >
              <image
                v-if="getItemImageSrc(item)"
                class="purchase-item__photo"
                :src="getItemImageSrc(item)"
                mode="aspectFill"
                @error="markImageFailed(item.imageUrl, item.updatedAt)"
              />
              <line-icon v-else name="medicine-calculator" size="64rpx" deco />
            </view>

            <view class="purchase-item__body">
              <view class="purchase-item__head">
                <text class="purchase-item__name">{{ item.name }}</text>
                <text v-if="item.isLowStock" class="purchase-item__low">偏低</text>
              </view>
              <text class="purchase-item__meta">
                现剩 {{ formatQuantity(item.estimatedRemainingQuantity) }}{{ item.unitLabel }} ·
                每日 {{ formatQuantity(item.dailyConsumptionQuantity) }}{{ item.unitLabel }} ·
                每盒 {{ formatQuantity(item.unitsPerBox) }}{{ item.unitLabel }}
              </text>
              <text v-if="item.boxesToBuy > 0" class="purchase-item__gain">
                入库后 +{{ formatQuantity(item.boxesToBuy * item.unitsPerBox) }} {{ item.unitLabel }}
              </text>
              <text v-else class="purchase-item__enough-note">
                当前余量足够撑过未来 {{ medicineStore.targetDays }} 天
              </text>
            </view>

            <view class="purchase-item__side">
              <text :class="['purchase-item__boxes', { 'purchase-item__boxes--zero': item.boxesToBuy === 0 }]">
                {{ item.boxesToBuy > 0 ? `买 ${item.boxesToBuy} 盒` : '不用补' }}
              </text>
              <button
                v-if="item.boxesToBuy > 0"
                class="purchase-item__restock"
                hover-class="purchase-item__restock--pressed"
                :disabled="isRestocking"
                @tap="confirmRestockItem(item)"
              >
                {{ restockingId === item.id ? '入库中…' : '已买 · 入库' }}
              </button>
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
import { computed, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { MEDICINE_CALCULATOR_ROUTE } from '../../constants/navigation'
import { formatQuantity, useMedicineStore } from '../../stores/medicines'
import { useThemeStore } from '../../stores/theme'
import type { MedicinePurchasePlanItem } from '../../stores/medicines'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { useVariantImage } from '../../hooks/use-variant-image'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const TARGET_DAY_PRESETS = [7, 15, 30, 60, 90] as const

const canvasWidth = 750
const CANVAS_PADDING = 36
const CANVAS_ROW_HEIGHT = 360
const CANVAS_IMAGE_SIZE = 300
const CANVAS_BASE_HEIGHT = 340
const CANVAS_FOOTER = 72

const medicineStore = useMedicineStore()
const themeStore = useThemeStore()
const isSavingImage = ref(false)
const restockingId = ref<string | null>(null)
const isBatchRestocking = ref(false)
const targetDaysDraft = ref(String(medicineStore.targetDays))
const { getSrc: getVariantImageSrc, markFailed: markImageFailed } = useVariantImage('thumbnail')

watch(
  () => medicineStore.targetDays,
  (days) => {
    targetDaysDraft.value = String(days)
  }
)

const isRestocking = computed(() => isBatchRestocking.value || restockingId.value !== null)
const purchaseNeededItems = computed(() =>
  medicineStore.purchasePlanItems.filter(item => item.boxesToBuy > 0)
)

const exportItems = computed(() => {
  return purchaseNeededItems.value.length > 0
    ? purchaseNeededItems.value
    : medicineStore.purchasePlanItems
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

function selectTargetDaysPreset (days: number) {
  triggerLightHaptic()
  targetDaysDraft.value = String(days)
  medicineStore.setTargetDays(days)
}

function stepTargetDays (delta: number) {
  triggerLightHaptic()
  const next = Math.min(999, Math.max(1, medicineStore.targetDays + delta))
  targetDaysDraft.value = String(next)
  medicineStore.setTargetDays(next)
}

function handleTargetDaysInput (event: { detail: { value: string } }) {
  const raw = event.detail.value.replace(/[^\d]/g, '')
  targetDaysDraft.value = raw
  const parsed = Number(raw)
  if (Number.isFinite(parsed) && parsed >= 1) {
    medicineStore.setTargetDays(parsed)
  }
}

function commitTargetDaysDraft () {
  const parsed = Number(targetDaysDraft.value)
  if (!Number.isFinite(parsed) || parsed < 1) {
    targetDaysDraft.value = String(medicineStore.targetDays)
    return
  }
  medicineStore.setTargetDays(parsed)
  targetDaysDraft.value = String(medicineStore.targetDays)
}

function getItemImageSrc (item: MedicinePurchasePlanItem) {
  if (!item.imageUrl) return ''
  return getVariantImageSrc(item.imageUrl, item.updatedAt)
}

function previewItemImage (item: MedicinePurchasePlanItem) {
  const src = getItemImageSrc(item)
  if (!src) return
  Taro.previewImage({
    current: src,
    urls: [src]
  })
}

async function confirmRestockItem (item: MedicinePurchasePlanItem) {
  if (item.boxesToBuy <= 0 || isRestocking.value) return
  triggerLightHaptic()
  const addedUnits = formatQuantity(item.boxesToBuy * item.unitsPerBox)
  const { confirm } = await Taro.showModal({
    title: '确认已买并入库？',
    content: `将为「${item.name}」补入 ${item.boxesToBuy} 盒（共 ${addedUnits} ${item.unitLabel}）。`,
    confirmText: '确认入库',
    confirmColor: themeStore.chrome.primary
  })
  if (!confirm) return

  restockingId.value = item.id
  try {
    await medicineStore.adjustMedicineStock(item.id, { addedBoxes: item.boxesToBuy })
    triggerMediumHaptic()
    Taro.showToast({ title: `已入库 ${item.boxesToBuy} 盒`, icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '入库失败，请稍后重试',
      icon: 'none'
    })
  } finally {
    restockingId.value = null
  }
}

async function confirmBatchRestock () {
  const targets = purchaseNeededItems.value.map(item => ({
    id: item.id,
    name: item.name,
    boxesToBuy: item.boxesToBuy
  }))
  if (targets.length === 0 || isRestocking.value) return

  triggerLightHaptic()
  const totalBoxes = targets.reduce((sum, item) => sum + item.boxesToBuy, 0)
  const { confirm } = await Taro.showModal({
    title: '一键全部入库？',
    content: `将按当前清单为 ${targets.length} 种药品共补入 ${totalBoxes} 盒，确认都已买齐了吗？`,
    confirmText: '全部入库',
    confirmColor: themeStore.chrome.primary
  })
  if (!confirm) return

  isBatchRestocking.value = true
  let succeededCount = 0
  let succeededBoxes = 0
  const failedNames: string[] = []

  try {
    for (const target of targets) {
      try {
        await medicineStore.adjustMedicineStock(target.id, { addedBoxes: target.boxesToBuy })
        succeededCount += 1
        succeededBoxes += target.boxesToBuy
      } catch {
        failedNames.push(target.name)
      }
    }

    if (failedNames.length === 0) {
      triggerMediumHaptic()
      Taro.showToast({ title: `已全部入库 ${succeededBoxes} 盒`, icon: 'success' })
    } else if (succeededCount > 0) {
      Taro.showToast({
        title: `已入库 ${succeededCount} 种，${failedNames.length} 种失败`,
        icon: 'none'
      })
    } else {
      Taro.showToast({ title: '批量入库失败，请稍后重试', icon: 'none' })
    }
  } finally {
    isBatchRestocking.value = false
  }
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
    triggerMediumHaptic()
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
  padding: 20rpx 28rpx calc(56rpx + env(safe-area-inset-bottom));
}

.purchase-header {
  position: relative;
  overflow: hidden;
  padding: 28rpx 26rpx 24rpx;
  border: 1rpx solid var(--border-soft);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
}

.purchase-header__orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0.48;
}

.purchase-header__orb--a {
  top: -56rpx;
  right: -36rpx;
  width: 210rpx;
  height: 210rpx;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
}

.purchase-header__orb--b {
  bottom: -64rpx;
  left: -40rpx;
  width: 190rpx;
  height: 190rpx;
  background: radial-gradient(circle, var(--paper-warm) 0%, transparent 72%);
}

.purchase-header__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.purchase-header__copy {
  flex: 1;
  min-width: 0;
}

.purchase-header__title {
  display: block;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.25;
}

.purchase-header__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.purchase-header__save {
  display: flex;
  min-width: 158rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 600;
  font-family: var(--font-body);
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.purchase-header__save::after,
.purchase-stepper__btn::after,
.purchase-preset::after,
.purchase-summary__batch::after,
.purchase-item__restock::after,
.purchase-empty__action::after {
  border: 0;
}

.purchase-header__save--pressed {
  transform: scale(0.97);
  opacity: 0.92;
}

.purchase-header__save[disabled] {
  opacity: 0.56;
  box-shadow: none;
}

/* 备药天数规划区 */
.purchase-target {
  position: relative;
  z-index: 2;
  margin-top: 20rpx;
  padding: 18rpx 18rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--card);
}

.purchase-target__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.purchase-target__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.purchase-stepper {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.purchase-stepper__btn {
  display: flex;
  width: 54rpx;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1;
}

.purchase-stepper__btn--pressed {
  background: var(--primary-bg);
  color: var(--primary);
}

.purchase-stepper__input {
  width: 92rpx;
  height: 54rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--paper);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 27rpx;
  font-weight: 700;
  text-align: center;
}

.purchase-stepper__unit {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.purchase-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.purchase-preset {
  display: flex;
  flex: 1;
  min-width: 92rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.purchase-preset--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.purchase-preset--pressed {
  transform: scale(0.96);
}

/* 汇总与一键全部入库 */
.purchase-summary {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  border-radius: 20rpx;
  background: var(--paper-warm);
}

.purchase-summary__stats {
  display: flex;
  align-items: center;
  gap: 18rpx;
  min-width: 0;
}

.purchase-summary__stat {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
}

.purchase-summary__num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1;
}

.purchase-summary__num--accent {
  color: var(--primary-strong);
}

.purchase-summary__text {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.purchase-summary__divider {
  width: 2rpx;
  height: 26rpx;
  background: var(--border-soft);
}

.purchase-summary__batch {
  display: flex;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.purchase-summary__batch--pressed {
  transform: scale(0.97);
  background: var(--primary-bg);
}

.purchase-summary__batch[disabled] {
  opacity: 0.56;
}

.purchase-summary__done {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 8rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 600;
}

/* 空态 */
.purchase-empty {
  display: flex;
  min-height: 320rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  margin-top: 22rpx;
  padding: 50rpx 32rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  text-align: center;
}

.purchase-empty__action {
  padding: 14rpx 32rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.2;
}

/* 明细列表 */
.purchase-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-top: 22rpx;
}

.purchase-item {
  position: relative;
  overflow: hidden;
  padding: 20rpx 22rpx;
  border: 1rpx solid var(--border-soft);
}

.purchase-item--enough {
  opacity: 0.72;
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
  width: 116rpx;
  height: 116rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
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

.purchase-item__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.purchase-item__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.purchase-item__low {
  flex-shrink: 0;
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1.2;
}

.purchase-item__meta {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
}

.purchase-item__gain {
  display: block;
  margin-top: 6rpx;
  color: var(--primary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.35;
}

.purchase-item__enough-note {
  display: block;
  margin-top: 6rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.35;
}

.purchase-item__side {
  display: flex;
  min-width: 146rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
  gap: 10rpx;
}

.purchase-item__boxes {
  display: inline-block;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  white-space: nowrap;
}

.purchase-item__boxes--zero {
  color: var(--text-secondary);
  font-size: 26rpx;
  font-weight: 600;
}

.purchase-item__restock {
  display: flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.purchase-item__restock--pressed {
  transform: scale(0.96);
  background: var(--primary-light);
}

.purchase-item__restock[disabled] {
  opacity: 0.56;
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
