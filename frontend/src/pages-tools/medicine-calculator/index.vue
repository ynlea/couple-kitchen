<template>
  <page-shell show-back back-title="用药计算器" :back-fallback-url="DISCOVER_ROUTE">
    <template #headerAction>
      <button class="mc-header-add" aria-label="添加药品" @tap="openCreateForm">
        <line-icon name="plus" size="42rpx" />
      </button>
    </template>

    <view class="medicine-page">
      <!-- 顶部柔雾渐变总览卡 + 采购清单入口 -->
      <view class="mc-hero">
        <view class="mc-hero__orb" />
        <view class="mc-hero__top">
          <view class="mc-hero__stats">
            <view class="mc-hero__stat">
              <text class="mc-hero__num">{{ medicineStore.summary.total }}</text>
              <text class="mc-hero__label">在服药品</text>
            </view>
            <view class="mc-hero__divider" />
            <view class="mc-hero__stat">
              <text :class="['mc-hero__num', { 'mc-hero__num--alert': medicineStore.summary.lowStock > 0 }]">
                {{ medicineStore.summary.lowStock }}
              </text>
              <text class="mc-hero__label">余量预警</text>
            </view>
            <view class="mc-hero__divider" />
            <view class="mc-hero__stat">
              <text class="mc-hero__num">{{ medicineStore.purchasePlanSummary.totalBoxes }}</text>
              <text class="mc-hero__label">建议补盒</text>
            </view>
          </view>

          <button class="mc-hero__cart" @tap="goToPurchaseList">
            <line-icon name="cart" size="28rpx" />
            <text>采购清单</text>
            <line-icon name="arrow-right" size="22rpx" />
          </button>
        </view>
        <text class="mc-hero__sub">
          按备药 {{ medicineStore.purchasePlanSummary.targetDays }} 天估算 · 需补 {{ medicineStore.purchasePlanSummary.purchaseNeeded }} 种药品
        </text>
      </view>

      <!-- 状态快速筛选胶囊 -->
      <view v-if="medicineStore.medicineViews.length > 0" class="mc-filters">
        <button
          :class="['mc-filter-pill', { 'mc-filter-pill--active': activeFilter === 'all' }]"
          @tap="setFilter('all')"
        >
          全部 {{ medicineStore.medicineViews.length }}
        </button>
        <button
          :class="['mc-filter-pill', { 'mc-filter-pill--active': activeFilter === 'low' }]"
          @tap="setFilter('low')"
        >
          快没了 {{ medicineStore.lowStockMedicines.length }}
        </button>
        <button
          :class="['mc-filter-pill', { 'mc-filter-pill--active': activeFilter === 'purchase' }]"
          @tap="setFilter('purchase')"
        >
          需补货 {{ medicineStore.purchaseNeededMedicines.length }}
        </button>
      </view>

      <view v-if="medicineStore.isLoading && medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <view class="washi-strip" />
        <line-icon name="medicine-calculator" size="72rpx" />
        <text>正在同步用药清单…</text>
      </view>

      <view v-else-if="medicineStore.lastError && medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text>{{ medicineStore.lastError }}</text>
        <button class="mc-state__action" @tap="loadMedicines">重试</button>
      </view>

      <view v-else-if="medicineStore.medicineViews.length === 0" class="mc-state journal-card">
        <view class="washi-strip" />
        <line-icon name="deco-petal" size="72rpx" />
        <text class="mc-state__title">还没有添加药品</text>
        <text class="mc-state__desc">记录常备药余量与日耗，快用完前自动算出要买几盒</text>
        <button class="mc-state__action" @tap="openCreateForm">添加第一种药</button>
      </view>

      <view v-else-if="filteredMedicines.length === 0" class="mc-state journal-card">
        <view class="washi-strip" />
        <line-icon name="check" size="64rpx" />
        <text class="mc-state__title">{{ activeFilter === 'low' ? '目前没有快用完的药品' : '当前库存充足，暂不需要补货' }}</text>
        <button class="mc-state__action mc-state__action--soft" @tap="setFilter('all')">查看全部药品</button>
      </view>

      <medicine-card-list
        v-else
        :medicines="filteredMedicines"
        :target-days="medicineStore.targetDays"
        @refill="openRefillForm"
        @calibrate="openCalibrateForm"
        @missed-dose="openMissedDoseForm"
        @edit="openEditForm"
      />
    </view>

    <!-- 统一全局弹窗：快捷补药/校准/漏服用底部悬浮卡，新建/编辑用贴底自适应抽屉 -->
    <template #floating>
      <app-bottom-sheet
        :open="Boolean(formMode)"
        :title="formTitle"
        :description="formDescription"
        icon="medicine-calculator"
        :variant="formSheetVariant"
        :content-key="formMode ?? ''"
        :busy="medicineStore.isSaving"
        @close="requestCloseForm"
      >
        <view v-if="formMode === 'calibrate'" class="mc-sheet-body">
          <view class="mc-sheet-banner">
            <text class="mc-sheet-banner__label">当前估算剩余</text>
            <text class="mc-sheet-banner__val">
              {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}
            </text>
          </view>
          <view class="mc-sheet-group">
            <text class="mc-field__label">实际清点剩余（{{ selectedMedicine?.unitLabel || '片' }}）</text>
            <input v-model="calibrateForm.actualRemainingQuantity" class="mc-field__input" type="digit" placeholder="例如 34" />
            <text class="mc-field__hint">保存后将以今日为基准重新计算后续余量与可用天数。</text>
          </view>
        </view>

        <view v-else-if="formMode === 'refill'" class="mc-sheet-body">
          <view class="mc-sheet-banner">
            <text class="mc-sheet-banner__label">当前估算剩余</text>
            <text class="mc-sheet-banner__val">
              {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}
            </text>
          </view>
          <view class="mc-sheet-group">
            <text class="mc-field__label">快捷补整盒</text>
            <view class="mc-quick-chips">
              <button
                v-for="count in [1, 2, 3, 4]"
                :key="count"
                :class="['mc-quick-chip', { 'mc-quick-chip--active': refillForm.addedBoxes === String(count) }]"
                @tap="pickRefillBoxes(count)"
              >
                +{{ count }} 盒
              </button>
            </view>
            <view class="mc-field--split">
              <view>
                <text class="mc-field__label">新增盒数</text>
                <input v-model="refillForm.addedBoxes" class="mc-field__input" type="digit" placeholder="0" />
              </view>
              <view>
                <text class="mc-field__label">新增零散（{{ selectedMedicine?.unitLabel || '片' }}）</text>
                <input v-model="refillForm.addedUnits" class="mc-field__input" type="digit" placeholder="0" />
              </view>
            </view>
            <text v-if="refillPreviewText" class="mc-field__preview">{{ refillPreviewText }}</text>
          </view>
        </view>

        <view v-else-if="formMode === 'missed-dose'" class="mc-sheet-body">
          <view class="mc-sheet-banner">
            <text class="mc-sheet-banner__label">当前估算剩余</text>
            <text class="mc-sheet-banner__val">
              {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}
            </text>
          </view>
          <view class="mc-sheet-group">
            <text class="mc-field__label">快捷登记漏服</text>
            <view class="mc-quick-chips">
              <button
                v-for="preset in missedDosePresets"
                :key="preset.label"
                :class="['mc-quick-chip', { 'mc-quick-chip--active': missedDoseForm.missedUnits === preset.value }]"
                @tap="pickMissedUnits(preset.value)"
              >
                {{ preset.label }}
              </button>
            </view>
            <text class="mc-field__label">漏服数量（{{ selectedMedicine?.unitLabel || '片' }}）</text>
            <input v-model="missedDoseForm.missedUnits" class="mc-field__input" type="digit" :placeholder="`填写漏服${selectedMedicine?.unitLabel || '片'}数`" />
            <text class="mc-field__hint">漏服的数量会自动补回当前库存，避免估算偏少。</text>
          </view>
        </view>

        <view v-else-if="formMode === 'create' || formMode === 'edit'" class="mc-sheet-body">
          <view class="mc-sheet-group">
            <text class="mc-field__label">药品名称</text>
            <input v-model="medicineForm.name" class="mc-field__input" maxlength="80" placeholder="例如：维生素 D3" />
          </view>

          <view class="mc-sheet-group">
            <text class="mc-field__label">计量单位</text>
            <view class="mc-unit-chips">
              <button
                v-for="unit in unitPresets"
                :key="unit"
                :class="['mc-quick-chip', { 'mc-quick-chip--active': medicineForm.unitLabel === unit }]"
                @tap="pickUnitLabel(unit)"
              >
                {{ unit }}
              </button>
            </view>
            <view class="mc-field--split">
              <view>
                <text class="mc-field__label">自定义单位</text>
                <input v-model="medicineForm.unitLabel" class="mc-field__input" maxlength="8" placeholder="片" />
              </view>
              <view>
                <text class="mc-field__label">一盒数量</text>
                <input v-model="medicineForm.unitsPerBox" class="mc-field__input" type="digit" placeholder="24" />
              </view>
            </view>
          </view>

          <view class="mc-sheet-group">
            <text class="mc-field__label">当前库存剩余</text>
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

            <text class="mc-field__label mc-field__label--gap">每天消耗（{{ medicineForm.unitLabel.trim() || '片' }}）</text>
            <view class="mc-quick-chips">
              <button
                v-for="dose in ['0.5', '1', '2', '3']"
                :key="dose"
                :class="['mc-quick-chip', { 'mc-quick-chip--active': medicineForm.dailyConsumptionQuantity === dose }]"
                @tap="pickDailyDose(dose)"
              >
                {{ dose }} {{ medicineForm.unitLabel.trim() || '片' }}
              </button>
            </view>
            <input v-model="medicineForm.dailyConsumptionQuantity" class="mc-field__input" type="digit" placeholder="1" />
          </view>

          <view class="mc-sheet-group">
            <text class="mc-field__label">药品包装图（可选，方便买药对照）</text>
            <view class="mc-image-picker">
              <image
                v-if="medicineForm.imageLocalPath || medicineForm.imageUrl"
                class="mc-image-picker__preview"
                :src="medicineForm.imageLocalPath || getDisplayImageUrl(medicineForm.imageUrl)"
                mode="aspectFill"
              />
              <view v-else class="mc-image-picker__empty" @tap="chooseMedicineImage">
                <line-icon name="upload-image" size="42rpx" />
                <text>选择图片</text>
              </view>
              <view class="mc-image-picker__actions">
                <button class="mc-image-picker__action" @tap="chooseMedicineImage">
                  {{ medicineForm.imageUrl || medicineForm.imageLocalPath ? '替换图片' : '选择图片' }}
                </button>
                <button v-if="medicineForm.imageUrl || medicineForm.imageLocalPath" class="mc-image-picker__action mc-image-picker__action--muted" @tap="clearMedicineImage">
                  清空
                </button>
              </view>
            </view>
          </view>
        </view>

        <template #footer>
          <text v-if="formError" class="mc-sheet__error">{{ formError }}</text>
          <view class="mc-sheet__footer-row">
            <button
              v-if="formMode === 'edit' && selectedMedicine"
              class="mc-sheet__danger"
              :disabled="medicineStore.isSaving"
              @tap="confirmArchive(selectedMedicine)"
            >
              停用药品
            </button>
            <button class="mc-sheet__submit" :disabled="medicineStore.isSaving" @tap="submitForm">
              {{ medicineStore.isSaving ? '保存中…' : submitButtonLabel }}
            </button>
          </view>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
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
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type MedicineFilter = 'all' | 'low' | 'purchase'
type MedicineFormMode = 'create' | 'edit' | 'refill' | 'calibrate' | 'missed-dose' | null

const unitPresets = ['片', '粒', '袋', '支', '滴', 'ml']

const medicineStore = useMedicineStore()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const activeFilter = ref<MedicineFilter>('all')
const formMode = ref<MedicineFormMode>(null)
const selectedMedicine = ref<MedicineView | null>(null)
const formError = ref('')
const initialSnapshot = ref('')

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

const filteredMedicines = computed(() => {
  if (activeFilter.value === 'low') return medicineStore.lowStockMedicines
  if (activeFilter.value === 'purchase') return medicineStore.purchaseNeededMedicines
  return medicineStore.medicineViews
})

const formTitle = computed(() => {
  if (formMode.value === 'refill') return '补药入库'
  if (formMode.value === 'calibrate') return '校准库存'
  if (formMode.value === 'missed-dose') return '漏服登记'
  return formMode.value === 'edit' ? '编辑药品' : '添加药品'
})

const formDescription = computed(() => {
  if (selectedMedicine.value) return selectedMedicine.value.name
  return '填写规格与日耗，自动追踪可用天数'
})

const formSheetVariant = computed(() => {
  if (formMode.value === 'create' || formMode.value === 'edit') return 'sheet'
  return 'floating'
})

const submitButtonLabel = computed(() => {
  if (formMode.value === 'refill') return '确认入库'
  if (formMode.value === 'calibrate') return '确认校准'
  if (formMode.value === 'missed-dose') return '确认补回'
  return formMode.value === 'edit' ? '保存修改' : '添加药品'
})

const missedDosePresets = computed(() => {
  const daily = selectedMedicine.value?.dailyConsumptionQuantity ?? 1
  const unit = selectedMedicine.value?.unitLabel || '片'
  const items = [
    { label: `漏服 1 次 (${formatQuantity(daily)}${unit})`, value: formatQuantity(daily) },
    { label: `漏服 2 天 (${formatQuantity(daily * 2)}${unit})`, value: formatQuantity(daily * 2) }
  ]
  if (daily >= 2) {
    items.unshift({ label: `漏服半天 (${formatQuantity(daily / 2)}${unit})`, value: formatQuantity(daily / 2) })
  }
  return items
})

const refillPreviewText = computed(() => {
  const med = selectedMedicine.value
  if (!med) return ''
  const boxes = Number(refillForm.addedBoxes) || 0
  const units = Number(refillForm.addedUnits) || 0
  const addedTotal = (boxes * med.unitsPerBox) + units
  if (addedTotal <= 0) return ''
  const nextTotal = med.estimatedRemainingQuantity + addedTotal
  const nextDays = med.dailyConsumptionQuantity > 0 ? nextTotal / med.dailyConsumptionQuantity : 0
  return `入库后预计剩余 ${formatQuantity(nextTotal)} ${med.unitLabel} · 约可用 ${formatQuantity(nextDays)} 天`
})

const isDirty = computed(() => Boolean(formMode.value) && initialSnapshot.value !== serializeCurrentForm())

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

function setFilter (next: MedicineFilter) {
  triggerLightHaptic()
  activeFilter.value = next
}

function goToPurchaseList () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: MEDICINE_PURCHASE_LIST_ROUTE })
}

function openCreateForm () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  selectedMedicine.value = null
  formMode.value = 'create'
  formError.value = ''
  Object.assign(medicineForm, {
    name: '',
    unitLabel: '片',
    baselineRemainingBoxes: '',
    baselineRemainingUnits: '',
    dailyConsumptionQuantity: '1',
    unitsPerBox: '',
    imageUrl: null,
    imageObjectKey: null,
    imageLocalPath: null
  })
  initialSnapshot.value = serializeCurrentForm()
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
  initialSnapshot.value = serializeCurrentForm()
}

function openRefillForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'refill'
  formError.value = ''
  Object.assign(refillForm, {
    addedBoxes: medicine.boxesToBuy > 0 ? String(medicine.boxesToBuy) : '1',
    addedUnits: ''
  })
  initialSnapshot.value = serializeCurrentForm()
}

function openCalibrateForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'calibrate'
  formError.value = ''
  calibrateForm.actualRemainingQuantity = formatQuantity(medicine.estimatedRemainingQuantity)
  initialSnapshot.value = serializeCurrentForm()
}

function openMissedDoseForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'missed-dose'
  formError.value = ''
  missedDoseForm.missedUnits = formatQuantity(medicine.dailyConsumptionQuantity)
  initialSnapshot.value = serializeCurrentForm()
}

async function requestCloseForm () {
  if (medicineStore.isSaving) return
  if (isDirty.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存修改？',
      content: '当前填写的内容尚未保存，关闭后将丢失。',
      confirmText: '放弃修改',
      confirmColor: themeStore.chrome.confirm,
      cancelText: '继续编辑'
    })
    if (!confirm) return
  }
  closeForm()
}

function closeForm () {
  formMode.value = null
  selectedMedicine.value = null
  formError.value = ''
  initialSnapshot.value = ''
}

function serializeCurrentForm () {
  if (formMode.value === 'refill') return JSON.stringify({ ...refillForm })
  if (formMode.value === 'calibrate') return JSON.stringify({ ...calibrateForm })
  if (formMode.value === 'missed-dose') return JSON.stringify({ ...missedDoseForm })
  return JSON.stringify({ ...medicineForm })
}

function pickRefillBoxes (count: number) {
  triggerLightHaptic()
  refillForm.addedBoxes = String(count)
}

function pickMissedUnits (val: string) {
  triggerLightHaptic()
  missedDoseForm.missedUnits = val
}

function pickUnitLabel (unit: string) {
  triggerLightHaptic()
  medicineForm.unitLabel = unit
}

function pickDailyDose (dose: string) {
  triggerLightHaptic()
  medicineForm.dailyConsumptionQuantity = dose
}

async function chooseMedicineImage () {
  try {
    const paths = await pickAndCropImages({
      count: 1,
      cropScale: '1:1',
      sizeType: ['original', 'compressed'],
      sourceType: ['album', 'camera']
    })
    const filePath = paths[0]
    if (filePath) medicineForm.imageLocalPath = filePath
  } catch {
    // 取消选图保持表单不变
  }
}

function clearMedicineImage () {
  triggerLightHaptic()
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
    triggerMediumHaptic()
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

async function confirmArchive (medicine: MedicineView) {
  const { confirm } = await Taro.showModal({
    title: '停用药品',
    content: `确定停用「${medicine.name}」吗？停用后不会出现在当前清单里。`,
    confirmText: '确认停用',
    confirmColor: themeStore.chrome.confirm
  })
  if (!confirm) return
  try {
    await medicineStore.archiveMedicine(medicine.id)
    closeForm()
    triggerMediumHaptic()
    Taro.showToast({ title: '已停用', icon: 'success' })
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '停用失败', icon: 'none' })
  }
}
</script>

<style lang="scss">
.medicine-page {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 16rpx 26rpx 56rpx;
}

.mc-header-add {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 20rpx 0 12rpx;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  line-height: 1;
}

.mc-header-add::after {
  border: 0;
}

/* 顶部总览横幅 */
.mc-hero {
  position: relative;
  overflow: hidden;
  padding: 22rpx 24rpx 20rpx;
  border: 1rpx solid var(--border);
  border-radius: 28rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.mc-hero__orb {
  position: absolute;
  top: -40rpx;
  right: -30rpx;
  width: 180rpx;
  height: 180rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.mc-hero__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.mc-hero__stats {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 18rpx;
}

.mc-hero__stat {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.mc-hero__num {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.mc-hero__num--alert {
  color: var(--danger);
}

.mc-hero__label {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.mc-hero__divider {
  width: 1rpx;
  height: 44rpx;
  background: var(--border);
}

.mc-hero__cart {
  display: inline-flex;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 0 22rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.mc-hero__cart::after {
  border: 0;
}

.mc-hero__sub {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
  color: var(--text-secondary);
  font-size: 21rpx;
}

/* 筛选胶囊 */
.mc-filters {
  display: flex;
  gap: 10rpx;
}

.mc-filter-pill {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.mc-filter-pill::after {
  border: 0;
}

.mc-filter-pill--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

/* 状态卡片 */
.mc-state {
  position: relative;
  display: flex;
  min-height: 360rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  padding: 50rpx 32rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  text-align: center;
}

.mc-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.mc-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.mc-state__action {
  margin-top: 8rpx;
  padding: 14rpx 36rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.mc-state__action--soft {
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: none;
}

/* 统一弹窗内部样式 */
.mc-sheet-body {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.mc-sheet-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--primary-bg);
}

.mc-sheet-banner__label {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.mc-sheet-banner__val {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
}

.mc-sheet-group {
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.mc-field--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
}

.mc-field__label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
}

.mc-field__label--gap {
  margin-top: 18rpx;
}

.mc-field__hint {
  display: block;
  margin-top: 10rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
  line-height: 1.45;
}

.mc-field__preview {
  display: block;
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
}

.mc-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.mc-unit-chips {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8rpx;
  margin-bottom: 14rpx;
}

.mc-quick-chip {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  box-sizing: border-box;
}

.mc-quick-chip::after {
  border: 0;
}

.mc-quick-chip--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.mc-field__input {
  width: 100%;
  height: 76rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.mc-remaining-inputs {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32rpx minmax(0, 1fr);
  align-items: center;
  gap: 10rpx;
}

.mc-remaining-input {
  display: flex;
  min-width: 0;
  height: 76rpx;
  align-items: center;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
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
  font-weight: 700;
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
  width: 124rpx;
  height: 124rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx dashed var(--border);
  border-radius: 18rpx;
  background: var(--card);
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
  height: 58rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 56rpx;
}

.mc-image-picker__action::after {
  border: 0;
}

.mc-image-picker__action--muted {
  background: var(--card);
  color: var(--text-secondary);
}

.mc-sheet__error {
  display: block;
  margin-bottom: 12rpx;
  color: var(--danger);
  font-size: 23rpx;
}

.mc-sheet__footer-row {
  display: flex;
  gap: 14rpx;
}

.mc-sheet__danger {
  display: flex;
  flex: 1;
  min-height: 82rpx;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--danger);
  font-size: 25rpx;
  font-weight: 600;
}

.mc-sheet__danger::after,
.mc-sheet__submit::after {
  border: 0;
}

.mc-sheet__submit {
  display: flex;
  flex: 2;
  min-height: 82rpx;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.mc-sheet__submit[disabled],
.mc-sheet__danger[disabled] {
  opacity: 0.52;
}
</style>
