<template>
  <page-shell show-back back-title="用药计算器" :back-fallback-url="DISCOVER_ROUTE" :scrollable="false">
    <template #headerAction>
      <button class="mc-header-add" aria-label="添加药品" @tap="openCreateForm">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>

    <view class="medicine-page">
      <view class="mc-purchase-bar" @tap="goToPurchaseList">
        <view class="mc-purchase-bar__bg" />
        <line-icon name="cart" size="36rpx" deco />
        <text class="mc-purchase-bar__text">
          需补 <text class="mc-purchase-bar__num">{{ medicineStore.purchasePlanSummary.purchaseNeeded }}</text> 种 ·
          共 <text class="mc-purchase-bar__num">{{ medicineStore.purchasePlanSummary.totalBoxes }}</text> 盒
        </text>
        <view class="mc-purchase-bar__action">
          <text>采购清单</text>
          <line-icon name="arrow-right" size="24rpx" />
        </view>
      </view>

      <view v-if="medicineStore.isLoading && medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <line-icon name="medicine-calculator" size="72rpx" />
        <text>正在同步用药清单…</text>
      </view>

      <view v-else-if="medicineStore.lastError && medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <line-icon name="info" size="72rpx" />
        <text>{{ medicineStore.lastError }}</text>
        <button class="mc-state__action" @tap="loadMedicines">重试</button>
      </view>

      <view v-else-if="medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <line-icon name="deco-petal" size="72rpx" />
        <text>还没有添加药品</text>
        <button class="mc-state__action" @tap="openCreateForm">添加第一种药</button>
      </view>

      <view v-else class="mc-list-panel" :style="{ height: `${listHeight}px` }">
        <medicine-card-list
          :medicines="medicineStore.medicineViews"
          :height="listHeight"
          @refill="openRefillForm"
          @calibrate="openCalibrateForm"
          @missed-dose="openMissedDoseForm"
          @edit="openEditForm"
          @archive="confirmArchive"
        />
      </view>
    </view>

    <template #floating>
      <view v-if="formMode" class="mc-overlay" @tap="closeForm">
        <view class="mc-sheet journal-card" @tap.stop>
          <view class="washi-strip" />
          <view class="mc-sheet__close" @tap.stop="closeForm">
            <line-icon name="close" size="54rpx" />
          </view>
          <view class="mc-sheet__head">
            <text class="mc-sheet__title">{{ formTitle }}</text>
          </view>

          <template v-if="formMode === 'calibrate'">
            <text class="mc-sheet__hint">当前估算剩余 {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}</text>
            <view class="mc-field">
              <text class="mc-field__label">直接填写现在实际剩余</text>
              <input v-model="calibrateForm.actualRemainingQuantity" class="mc-field__input" type="digit" placeholder="例如 34" />
            </view>
          </template>

          <template v-else-if="formMode === 'refill'">
            <text class="mc-sheet__hint">当前估算剩余 {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}</text>
            <view class="mc-field mc-field--split">
              <view>
                <text class="mc-field__label">新增盒数</text>
                <input v-model="refillForm.addedBoxes" class="mc-field__input" type="digit" placeholder="0" />
              </view>
              <view>
                <text class="mc-field__label">新增零散{{ selectedMedicine?.unitLabel || '片' }}</text>
                <input v-model="refillForm.addedUnits" class="mc-field__input" type="digit" placeholder="0" />
              </view>
            </view>
          </template>

          <template v-else-if="formMode === 'missed-dose'">
            <text class="mc-sheet__hint">当前估算剩余 {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}</text>
            <view class="mc-field">
              <text class="mc-field__label">漏服了 {{ selectedMedicine?.unitLabel || '片' }} 数</text>
              <input v-model="missedDoseForm.missedUnits" class="mc-field__input" type="digit" :placeholder="`漏服${selectedMedicine?.unitLabel || '片'}数`" />
            </view>
          </template>

          <template v-else>
            <view class="mc-field">
              <text class="mc-field__label">药名</text>
              <input v-model="medicineForm.name" class="mc-field__input" maxlength="80" placeholder="例如 维生素" />
            </view>
            <view class="mc-field mc-field--split">
              <view>
                <text class="mc-field__label">单位</text>
                <input v-model="medicineForm.unitLabel" class="mc-field__input" maxlength="8" placeholder="片" />
              </view>
              <view>
                <text class="mc-field__label">一盒数量</text>
                <input v-model="medicineForm.unitsPerBox" class="mc-field__input" type="digit" placeholder="24" />
              </view>
            </view>
            <view class="mc-field">
              <text class="mc-field__label">当前剩余</text>
              <view class="mc-remaining-inputs">
                <view class="mc-remaining-input">
                  <input v-model="medicineForm.baselineRemainingBoxes" type="number" placeholder="0" />
                  <text>盒</text>
                </view>
                <text class="mc-remaining-plus">+</text>
                <view class="mc-remaining-input">
                  <input v-model="medicineForm.baselineRemainingUnits" type="digit" placeholder="0" />
                  <text>{{ medicineForm.unitLabel.trim() || '片' }}</text>
                </view>
              </view>
            </view>
            <view class="mc-field">
              <text class="mc-field__label">每天消耗（{{ medicineForm.unitLabel.trim() || '片' }}）</text>
              <input v-model="medicineForm.dailyConsumptionQuantity" class="mc-field__input" type="digit" placeholder="1" />
            </view>
            <view class="mc-field">
              <text class="mc-field__label">药品图片（可选）</text>
              <view class="mc-image-picker">
                <image
                  v-if="medicineForm.imageLocalPath || medicineForm.imageUrl"
                  class="mc-image-picker__preview"
                  :src="medicineForm.imageLocalPath || getDisplayImageUrl(medicineForm.imageUrl)"
                  mode="aspectFill"
                />
                <view v-else class="mc-image-picker__empty" @tap="chooseMedicineImage">
                  <line-icon name="upload-image" size="44rpx" />
                  <text>选择图片</text>
                </view>
                <view class="mc-image-picker__actions">
                  <button class="mc-image-picker__action" @tap="chooseMedicineImage">{{ medicineForm.imageUrl || medicineForm.imageLocalPath ? '替换' : '选择图片' }}</button>
                  <button v-if="medicineForm.imageUrl || medicineForm.imageLocalPath" class="mc-image-picker__action mc-image-picker__action--muted" @tap="clearMedicineImage">清空</button>
                </view>
              </view>
            </view>
          </template>

          <text v-if="formError" class="mc-sheet__error">{{ formError }}</text>
          <button class="mc-sheet__submit" :disabled="medicineStore.isSaving" @tap="submitForm">
            {{ medicineStore.isSaving ? '保存中…' : '保存' }}
          </button>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import MedicineCardList from '../../components/medicine-card-list/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISCOVER_ROUTE, MEDICINE_PURCHASE_LIST_ROUTE } from '../../constants/navigation'
import { formatQuantity, useMedicineStore } from '../../stores/medicines'
import type { MedicineView } from '../../stores/medicines'
import { uploadMedicineImage } from '../../services/uploads'
import { getDisplayImageUrl } from '../../utils/image-url'
import { pickAndCropImages } from '../../utils/image-picker'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const medicineStore = useMedicineStore()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const formMode = ref<'create' | 'edit' | 'refill' | 'calibrate' | 'missed-dose' | null>(null)
const selectedMedicine = ref<MedicineView | null>(null)
const formError = ref('')
const listHeight = ref(360)
const medicineForm = reactive({
  name: '',
  unitLabel: '片',
  baselineRemainingBoxes: '',
  baselineRemainingUnits: '',
  dailyConsumptionQuantity: '',
  unitsPerBox: '',
  imageUrl: null as string | null,
  imageObjectKey: null as string | null,
  imageLocalPath: null as string | null
})
const refillForm = reactive({
  addedBoxes: '',
  addedUnits: ''
})
const calibrateForm = reactive({
  actualRemainingQuantity: ''
})
const missedDoseForm = reactive({
  missedUnits: ''
})

const formTitle = computed(() => {
  if (formMode.value === 'refill') return '补药入库'
  if (formMode.value === 'calibrate') return '校准库存'
  if (formMode.value === 'missed-dose') return '漏药登记'
  return formMode.value === 'edit' ? '编辑药品' : '添加药品'
})

useDidShow(() => {
  updateListHeight()
  void loadMedicines()
})

function updateListHeight () {
  try {
    const systemInfo = Taro.getSystemInfoSync()
    const rpxRatio = systemInfo.windowWidth / 750
    const statusBarHeight = systemInfo.statusBarHeight ?? 0
    const safeAreaBottom = systemInfo.safeArea
      ? Math.max(0, systemInfo.screenHeight - systemInfo.safeArea.bottom)
      : 0
    const fixedHeaderRpx = 240
    const nextHeight = systemInfo.windowHeight - statusBarHeight - safeAreaBottom - (fixedHeaderRpx * rpxRatio)
    listHeight.value = Math.max(260, Math.floor(nextHeight))
  } catch {
    listHeight.value = 360
  }
}

async function loadMedicines () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    await medicineStore.loadMedicines()
  } catch {
    return
  }
}

function goToPurchaseList () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: MEDICINE_PURCHASE_LIST_ROUTE })
}

function openCreateForm () {
  topUpSubscriptionsOnUserGesture()
  selectedMedicine.value = null
  formMode.value = 'create'
  formError.value = ''
  Object.assign(medicineForm, {
    name: '',
    unitLabel: '片',
    baselineRemainingBoxes: '',
    baselineRemainingUnits: '',
    dailyConsumptionQuantity: '',
    unitsPerBox: '',
    imageUrl: null,
    imageObjectKey: null,
    imageLocalPath: null
  })
}

function openEditForm (medicine: MedicineView) {
  const remaining = splitRemainingQuantity(
    medicine.estimatedRemainingQuantity,
    medicine.unitsPerBox
  )
  selectedMedicine.value = medicine
  formMode.value = 'edit'
  formError.value = ''
  Object.assign(medicineForm, {
    name: medicine.name,
    unitLabel: medicine.unitLabel,
    baselineRemainingBoxes: remaining.boxes,
    baselineRemainingUnits: remaining.units,
    dailyConsumptionQuantity: formatQuantity(medicine.dailyConsumptionQuantity),
    unitsPerBox: formatQuantity(medicine.unitsPerBox),
    imageUrl: medicine.imageUrl,
    imageObjectKey: medicine.imageObjectKey,
    imageLocalPath: null
  })
}

function openRefillForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'refill'
  formError.value = ''
  Object.assign(refillForm, {
    addedBoxes: '',
    addedUnits: ''
  })
}

function openCalibrateForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'calibrate'
  formError.value = ''
  calibrateForm.actualRemainingQuantity = ''
}

function openMissedDoseForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'missed-dose'
  formError.value = ''
  missedDoseForm.missedUnits = ''
}

function closeForm () {
  if (medicineStore.isSaving) return
  formMode.value = null
  selectedMedicine.value = null
  formError.value = ''
}

async function chooseMedicineImage () {
  try {
    const paths = await pickAndCropImages({
      count: 1,
      cropScale: '1:1',
      // 允许用户勾选原图，避免强制压缩导致上传源已经模糊。
      sizeType: ['original', 'compressed'],
      sourceType: ['album', 'camera']
    })
    const filePath = paths[0]
    if (filePath) medicineForm.imageLocalPath = filePath
  } catch {
    // User cancellation should leave the current form unchanged.
  }
}

function clearMedicineImage () {
  medicineForm.imageLocalPath = null
  medicineForm.imageUrl = null
  medicineForm.imageObjectKey = null
}

async function submitForm () {
  topUpSubscriptionsOnUserGesture()
  formError.value = ''
  try {
    if (formMode.value === 'refill') {
      await submitRefillForm()
    } else if (formMode.value === 'calibrate') {
      await submitCalibrateForm()
    } else if (formMode.value === 'missed-dose') {
      await submitMissedDoseForm()
    } else if (formMode.value === 'edit') {
      await submitEditForm()
    } else if (formMode.value === 'create') {
      await submitCreateForm()
    }
    closeForm()
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败'
  }
}

async function submitMissedDoseForm () {
  if (!selectedMedicine.value) return
  const missedUnits = parseOptionalQuantity(missedDoseForm.missedUnits)
  if (missedUnits === undefined || missedUnits <= 0) {
    throw new Error('请填写有效的漏服数量')
  }
  await medicineStore.adjustMedicineStock(selectedMedicine.value.id, {
    addedUnits: missedUnits
  })
}

async function submitCreateForm () {
  await medicineStore.createMedicine(await getMedicineFormData())
}

async function submitEditForm () {
  if (!selectedMedicine.value) return
  await medicineStore.updateMedicine(selectedMedicine.value.id, await getMedicineFormData())
}

async function submitRefillForm () {
  if (!selectedMedicine.value) return
  const addedBoxes = parseOptionalQuantity(refillForm.addedBoxes)
  const addedUnits = parseOptionalQuantity(refillForm.addedUnits)
  if ((addedBoxes === undefined || addedBoxes <= 0) && (addedUnits === undefined || addedUnits <= 0)) {
    throw new Error('请填写新增盒数或零散数量')
  }
  await medicineStore.adjustMedicineStock(selectedMedicine.value.id, {
    addedBoxes,
    addedUnits
  })
}

async function submitCalibrateForm () {
  if (!selectedMedicine.value) return
  const actualRemainingQuantity = parseOptionalQuantity(calibrateForm.actualRemainingQuantity)
  if (actualRemainingQuantity === undefined) {
    throw new Error('请填写现在实际剩余')
  }
  await medicineStore.adjustMedicineStock(selectedMedicine.value.id, {
    actualRemainingQuantity
  })
}

async function getMedicineFormData () {
  const name = medicineForm.name.trim()
  const unitLabel = medicineForm.unitLabel.trim() || '片'
  const dailyConsumptionQuantity = parseRequiredQuantity(medicineForm.dailyConsumptionQuantity, '每天消耗')
  const unitsPerBox = parseRequiredQuantity(medicineForm.unitsPerBox, '一盒数量')
  const remainingBoxes = parseOptionalBoxQuantity(medicineForm.baselineRemainingBoxes) ?? 0
  const remainingUnits = parseOptionalQuantity(medicineForm.baselineRemainingUnits) ?? 0
  const baselineRemainingQuantity = (remainingBoxes * unitsPerBox) + remainingUnits
  if (!name) throw new Error('请填写药名')
  if (dailyConsumptionQuantity <= 0) throw new Error('每天消耗必须大于 0')
  if (unitsPerBox <= 0) throw new Error('一盒数量必须大于 0')
  let imageUrl = medicineForm.imageUrl
  let imageObjectKey = medicineForm.imageObjectKey
  if (medicineForm.imageLocalPath) {
    const token = medicineStoreToken()
    const uploaded = await uploadMedicineImage(token, medicineForm.imageLocalPath)
    imageUrl = uploaded.url
    imageObjectKey = uploaded.objectKey
  }
  return { name, unitLabel, baselineRemainingQuantity, dailyConsumptionQuantity, unitsPerBox, imageUrl, imageObjectKey }
}

function medicineStoreToken () {
  const token = authStore.accessToken
  if (!token) throw new Error('请先登录后再上传图片')
  return token
}

function parseRequiredQuantity (value: string | number, label: string) {
  const quantity = Number(value)
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error(`请填写正确的${label}`)
  return quantity
}

function parseOptionalQuantity (value: string | number) {
  if (String(value).trim() === '') return undefined
  const quantity = Number(value)
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error('请填写正确的数量')
  return quantity
}

function parseOptionalBoxQuantity (value: string | number) {
  const quantity = parseOptionalQuantity(value)
  if (quantity !== undefined && !Number.isInteger(quantity)) {
    throw new Error('盒数需要填写整数')
  }
  return quantity
}

function splitRemainingQuantity (total: number, unitsPerBox: number) {
  if (!Number.isFinite(unitsPerBox) || unitsPerBox <= 0) {
    return { boxes: '0', units: formatQuantity(total) }
  }
  const boxes = Math.floor(total / unitsPerBox)
  const units = Math.max(0, total - (boxes * unitsPerBox))
  return {
    boxes: String(boxes),
    units: formatQuantity(units)
  }
}

function confirmArchive (medicine: MedicineView) {
  Taro.showModal({
    title: '停用药品',
    content: `确定停用「${medicine.name}」吗？停用后不会出现在当前清单里。`,
    confirmText: '停用',
    confirmColor: themeStore.chrome.confirm
  }).then(async result => {
    if (!result.confirm) return
    try {
      await medicineStore.archiveMedicine(medicine.id)
      Taro.showToast({ title: '已停用', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '停用失败', icon: 'none' })
    }
  })
}
</script>

<style lang="scss">
.medicine-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 28rpx 32rpx 0;
}

.mc-header-add {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 20rpx 0 12rpx;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  line-height: 1;
}

.mc-header-add::after {
  border: 0;
}

.mc-purchase-bar {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
  padding: 20rpx 24rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow);
}

.mc-purchase-bar__bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, var(--primary-bg) 0%, transparent 62%);
  opacity: 0.55;
}

.mc-purchase-bar :deep(.line-icon) {
  position: relative;
  z-index: 1;
  color: var(--primary);
}

.mc-purchase-bar__text {
  position: relative;
  z-index: 1;
  flex: 1;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 500;
}

.mc-purchase-bar__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.mc-purchase-bar__action {
  position: relative;
  z-index: 1;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 20rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 22rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.mc-state {
  display: flex;
  min-height: 0;
  flex: 1;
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

.mc-state__action {
  padding: 14rpx 34rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.mc-list-panel {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.mc-overlay {
  position: fixed;
  inset: 0;
  z-index: 130;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--overlay);
  animation: sheet-fade-in 180ms ease-out;
}

.mc-sheet {
  position: relative;
  width: 100%;
  padding: 36rpx 32rpx calc(42rpx + env(safe-area-inset-bottom));
  border: 0;
  border-radius: 32rpx 32rpx 0 0;
  box-shadow: var(--shadow-lg);
  animation: sheet-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.mc-sheet__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  margin-bottom: 24rpx;
  padding-right: 84rpx;
}

.mc-sheet__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 600;
}

.mc-sheet__close {
  position: absolute;
  top: 22rpx;
  right: 22rpx;
  z-index: 10;
  display: flex;
  width: 60rpx;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.mc-sheet__hint,
.mc-sheet__error {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 18rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.mc-sheet__error {
  color: var(--danger);
}

.mc-field {
  position: relative;
  z-index: 2;
  margin-bottom: 18rpx;
}

.mc-field--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.mc-field__label {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 500;
}

.mc-field__input {
  width: 100%;
  height: 78rpx;
  padding: 0 22rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.mc-remaining-inputs {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 34rpx minmax(0, 1fr);
  align-items: center;
  gap: 10rpx;
}

.mc-remaining-input {
  display: flex;
  min-width: 0;
  height: 78rpx;
  align-items: center;
  padding: 0 18rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  box-sizing: border-box;
}

.mc-remaining-input input {
  min-width: 0;
  flex: 1;
  color: var(--text);
  font-size: 26rpx;
}

.mc-remaining-input text {
  overflow: hidden;
  max-width: 86rpx;
  flex-shrink: 0;
  color: var(--text-secondary);
  font-size: 23rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-remaining-plus {
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}

.mc-image-picker {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.mc-image-picker__preview,
.mc-image-picker__empty {
  display: flex;
  width: 132rpx;
  height: 132rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed var(--border);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--primary);
}

.mc-image-picker__empty {
  flex-direction: column;
  gap: 4rpx;
  font-size: 20rpx;
}

.mc-image-picker__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.mc-image-picker__action {
  height: 62rpx;
  margin: 0;
  padding: 0 24rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 62rpx;
}

.mc-image-picker__action--muted {
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.mc-sheet__submit {
  position: relative;
  z-index: 2;
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  margin-top: 22rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.mc-sheet__submit[disabled] {
  opacity: 0.7;
}
</style>
