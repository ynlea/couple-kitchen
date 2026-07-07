<template>
  <page-shell>
    <view class="medicine-page">
      <view class="medicine-hero journal-card">
        <view class="washi-strip" />
        <view>
          <text class="medicine-hero__title">用药计算器</text>
          <text class="medicine-hero__desc">按当前库存估算还能用几天，顺手算出要补几盒。</text>
        </view>
        <button class="medicine-hero__add" @tap="openCreateForm">
          <line-icon name="plus" size="34rpx" />
        </button>
      </view>

      <view class="summary-card journal-card">
        <view class="washi-strip" />
        <view class="target-row">
          <text class="target-row__label">采购目标天数</text>
          <input
            class="target-row__input"
            type="number"
            :value="String(medicineStore.targetDays)"
            @input="handleTargetDaysInput"
          />
        </view>
        <view class="summary-grid">
          <view class="summary-item">
            <text class="summary-item__value">{{ medicineStore.summary.total }}</text>
            <text class="summary-item__label">药品</text>
          </view>
          <view class="summary-item summary-item--warn">
            <text class="summary-item__value">{{ medicineStore.summary.lowStock }}</text>
            <text class="summary-item__label">低库存</text>
          </view>
          <view class="summary-item">
            <text class="summary-item__value">{{ medicineStore.summary.purchaseNeeded }}</text>
            <text class="summary-item__label">需补药</text>
          </view>
        </view>
      </view>

      <view v-if="medicineStore.isLoading && medicineStore.medicineViews.length === 0" class="medicine-state journal-card">
        <line-icon name="medicine-calculator" size="82rpx" />
        <text>正在同步用药清单...</text>
      </view>

      <view v-else-if="medicineStore.lastError && medicineStore.medicineViews.length === 0" class="medicine-state journal-card">
        <line-icon name="info" size="82rpx" />
        <text>{{ medicineStore.lastError }}</text>
        <button class="state-action" @tap="loadMedicines">重试</button>
      </view>

      <view v-else-if="medicineStore.medicineViews.length === 0" class="medicine-state journal-card">
        <line-icon name="sakura-petal" size="82rpx" />
        <text>还没有添加药品</text>
        <button class="state-action" @tap="openCreateForm">添加第一种药</button>
      </view>

      <view v-else class="medicine-list">
        <view
          v-for="medicine in medicineStore.medicineViews"
          :key="medicine.id"
          :class="['medicine-card', 'journal-card', { 'medicine-card--low': medicine.isLowStock }]"
        >
          <view class="washi-strip" />
          <view class="medicine-card__head">
            <view>
              <text class="medicine-card__name">{{ medicine.name }}</text>
              <text class="medicine-card__meta">每天 {{ formatQuantity(medicine.dailyConsumptionQuantity) }} {{ medicine.unitLabel }} · 一盒 {{ formatQuantity(medicine.unitsPerBox) }} {{ medicine.unitLabel }}</text>
            </view>
            <text v-if="medicine.isLowStock" class="medicine-card__badge">快没了</text>
          </view>

          <view class="medicine-metrics">
            <view class="medicine-metric">
              <text class="medicine-metric__value">{{ formatQuantity(medicine.estimatedRemainingQuantity) }}</text>
              <text class="medicine-metric__label">估算剩余 {{ medicine.unitLabel }}</text>
            </view>
            <view class="medicine-metric">
              <text class="medicine-metric__value">{{ formatQuantity(medicine.estimatedDaysRemaining) }}</text>
              <text class="medicine-metric__label">还能用 天</text>
            </view>
            <view class="medicine-metric">
              <text class="medicine-metric__value">{{ medicine.boxesToBuy }}</text>
              <text class="medicine-metric__label">需买 盒</text>
            </view>
          </view>

          <text class="medicine-card__updated">{{ getUpdatedText(medicine) }}</text>

          <view class="medicine-actions">
            <button class="medicine-action" @tap="openAdjustForm(medicine)">补药/校准</button>
            <button class="medicine-action" @tap="openEditForm(medicine)">编辑</button>
            <button class="medicine-action medicine-action--muted" @tap="confirmArchive(medicine)">停用</button>
          </view>
        </view>
      </view>
    </view>

    <view v-if="formMode" class="medicine-overlay" @tap="closeForm">
      <view class="medicine-sheet journal-card" @tap.stop>
        <view class="washi-strip" />
        <view class="medicine-sheet__head">
          <text class="medicine-sheet__title">{{ formTitle }}</text>
          <button class="medicine-sheet__close" @tap="closeForm">
            <line-icon name="close" size="34rpx" />
          </button>
        </view>

        <template v-if="formMode === 'adjust'">
          <text class="medicine-sheet__hint">当前估算剩余 {{ selectedMedicine ? formatQuantity(selectedMedicine.estimatedRemainingQuantity) : '0' }} {{ selectedMedicine?.unitLabel }}</text>
          <view class="medicine-field">
            <text class="medicine-field__label">直接填写现在实际剩余</text>
            <input v-model="adjustForm.actualRemainingQuantity" class="medicine-field__input" type="digit" placeholder="例如 34" />
          </view>
          <view class="medicine-field medicine-field--split">
            <view>
              <text class="medicine-field__label">新增盒数</text>
              <input v-model="adjustForm.addedBoxes" class="medicine-field__input" type="digit" placeholder="0" />
            </view>
            <view>
              <text class="medicine-field__label">新增零散{{ selectedMedicine?.unitLabel || '片' }}</text>
              <input v-model="adjustForm.addedUnits" class="medicine-field__input" type="digit" placeholder="0" />
            </view>
          </view>
        </template>

        <template v-else>
          <view class="medicine-field">
            <text class="medicine-field__label">药名</text>
            <input v-model="medicineForm.name" class="medicine-field__input" maxlength="80" placeholder="例如 维生素" />
          </view>
          <view class="medicine-field medicine-field--split">
            <view>
              <text class="medicine-field__label">单位</text>
              <input v-model="medicineForm.unitLabel" class="medicine-field__input" maxlength="8" placeholder="片" />
            </view>
            <view>
              <text class="medicine-field__label">一盒数量</text>
              <input v-model="medicineForm.unitsPerBox" class="medicine-field__input" type="digit" placeholder="24" />
            </view>
          </view>
          <view class="medicine-field medicine-field--split">
            <view>
              <text class="medicine-field__label">当前剩余</text>
              <input v-model="medicineForm.baselineRemainingQuantity" class="medicine-field__input" type="digit" placeholder="20" />
            </view>
            <view>
              <text class="medicine-field__label">每天消耗</text>
              <input v-model="medicineForm.dailyConsumptionQuantity" class="medicine-field__input" type="digit" placeholder="1" />
            </view>
          </view>
        </template>

        <text v-if="formError" class="medicine-sheet__error">{{ formError }}</text>
        <button class="medicine-sheet__submit" :disabled="medicineStore.isSaving" @tap="submitForm">
          {{ medicineStore.isSaving ? '保存中...' : '保存' }}
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { formatQuantity, useMedicineStore } from '../../stores/medicines'
import type { MedicineView } from '../../stores/medicines'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const medicineStore = useMedicineStore()
const formMode = ref<'create' | 'edit' | 'adjust' | null>(null)
const selectedMedicine = ref<MedicineView | null>(null)
const formError = ref('')
const medicineForm = reactive({
  name: '',
  unitLabel: '片',
  baselineRemainingQuantity: '',
  dailyConsumptionQuantity: '',
  unitsPerBox: ''
})
const adjustForm = reactive({
  actualRemainingQuantity: '',
  addedBoxes: '',
  addedUnits: ''
})

const formTitle = computed(() => {
  if (formMode.value === 'adjust') return '补药 / 校准库存'
  return formMode.value === 'edit' ? '编辑药品' : '添加药品'
})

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

function openCreateForm () {
  selectedMedicine.value = null
  formMode.value = 'create'
  formError.value = ''
  Object.assign(medicineForm, {
    name: '',
    unitLabel: '片',
    baselineRemainingQuantity: '',
    dailyConsumptionQuantity: '',
    unitsPerBox: ''
  })
}

function openEditForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'edit'
  formError.value = ''
  Object.assign(medicineForm, {
    name: medicine.name,
    unitLabel: medicine.unitLabel,
    baselineRemainingQuantity: formatQuantity(medicine.estimatedRemainingQuantity),
    dailyConsumptionQuantity: formatQuantity(medicine.dailyConsumptionQuantity),
    unitsPerBox: formatQuantity(medicine.unitsPerBox)
  })
}

function openAdjustForm (medicine: MedicineView) {
  selectedMedicine.value = medicine
  formMode.value = 'adjust'
  formError.value = ''
  Object.assign(adjustForm, {
    actualRemainingQuantity: '',
    addedBoxes: '',
    addedUnits: ''
  })
}

function closeForm () {
  if (medicineStore.isSaving) return
  formMode.value = null
  selectedMedicine.value = null
  formError.value = ''
}

async function submitForm () {
  formError.value = ''

  try {
    if (formMode.value === 'adjust') {
      await submitAdjustForm()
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

async function submitCreateForm () {
  const data = getMedicineFormData()
  await medicineStore.createMedicine(data)
}

async function submitEditForm () {
  if (!selectedMedicine.value) return
  const data = getMedicineFormData()
  await medicineStore.updateMedicine(selectedMedicine.value.id, data)
}

async function submitAdjustForm () {
  if (!selectedMedicine.value) return
  const actualRemainingQuantity = parseOptionalQuantity(adjustForm.actualRemainingQuantity)
  const addedBoxes = parseOptionalQuantity(adjustForm.addedBoxes)
  const addedUnits = parseOptionalQuantity(adjustForm.addedUnits)

  if (actualRemainingQuantity === undefined && addedBoxes === undefined && addedUnits === undefined) {
    throw new Error('请填写实际剩余，或填写新增盒数/数量')
  }

  await medicineStore.adjustMedicineStock(selectedMedicine.value.id, {
    actualRemainingQuantity,
    addedBoxes,
    addedUnits
  })
}

function getMedicineFormData () {
  const name = medicineForm.name.trim()
  const unitLabel = medicineForm.unitLabel.trim() || '片'
  const baselineRemainingQuantity = parseRequiredQuantity(medicineForm.baselineRemainingQuantity, '当前剩余')
  const dailyConsumptionQuantity = parseRequiredQuantity(medicineForm.dailyConsumptionQuantity, '每天消耗')
  const unitsPerBox = parseRequiredQuantity(medicineForm.unitsPerBox, '一盒数量')

  if (!name) throw new Error('请填写药名')
  if (dailyConsumptionQuantity <= 0) throw new Error('每天消耗必须大于 0')
  if (unitsPerBox <= 0) throw new Error('一盒数量必须大于 0')

  return {
    name,
    unitLabel,
    baselineRemainingQuantity,
    dailyConsumptionQuantity,
    unitsPerBox
  }
}

function parseRequiredQuantity (value: string, label: string) {
  const quantity = Number(value)
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error(`请填写正确的${label}`)
  }
  return quantity
}

function parseOptionalQuantity (value: string) {
  if (!value.trim()) return undefined
  const quantity = Number(value)
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('请填写正确的数量')
  }
  return quantity
}

function confirmArchive (medicine: MedicineView) {
  Taro.showModal({
    title: '停用药品',
    content: `确定停用「${medicine.name}」吗？停用后不会出现在当前清单里。`,
    confirmText: '停用',
    confirmColor: '#d85d85'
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
.medicine-page {
  padding: 28rpx 32rpx 56rpx;
}

.medicine-hero,
.summary-card,
.medicine-card,
.medicine-state,
.medicine-sheet {
  position: relative;
  overflow: hidden;
}

.medicine-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 32rpx;
}

.medicine-hero__title,
.medicine-hero__desc {
  display: block;
}

.medicine-hero__title {
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.medicine-hero__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.medicine-hero__add,
.medicine-sheet__close {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
}

.medicine-hero__add {
  width: 76rpx;
  height: 76rpx;
}

.summary-card {
  margin-top: 24rpx;
  padding: 28rpx;
}

.target-row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.target-row__label {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.target-row__input {
  width: 150rpx;
  height: 66rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx;
  background: var(--paper-warm);
  color: var(--primary);
  font-size: 28rpx;
  font-weight: 800;
  text-align: center;
}

.summary-grid,
.medicine-metrics {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14rpx;
}

.summary-grid {
  margin-top: 22rpx;
}

.summary-item,
.medicine-metric {
  min-width: 0;
  padding: 18rpx 8rpx;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 24rpx 10rpx;
  background: var(--paper-warm);
  text-align: center;
}

.summary-item__value,
.summary-item__label,
.medicine-metric__value,
.medicine-metric__label {
  display: block;
}

.summary-item__value,
.medicine-metric__value {
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 800;
}

.summary-item--warn .summary-item__value {
  color: #c45a78;
}

.summary-item__label,
.medicine-metric__label {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.medicine-state {
  display: flex;
  min-height: 360rpx;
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

.state-action {
  padding: 14rpx 28rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx;
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
}

.medicine-list {
  margin-top: 24rpx;
}

.medicine-card {
  margin-bottom: 24rpx;
  padding: 28rpx;
}

.medicine-card--low {
  border-color: rgba(216, 93, 133, 0.42);
}

.medicine-card__head,
.medicine-actions {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.medicine-card__head {
  justify-content: space-between;
}

.medicine-card__name,
.medicine-card__meta,
.medicine-card__updated {
  display: block;
}

.medicine-card__name {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.medicine-card__meta,
.medicine-card__updated {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.medicine-card__badge {
  flex-shrink: 0;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(216, 93, 133, 0.14);
  color: #c45a78;
  font-size: 20rpx;
  font-weight: 800;
}

.medicine-metrics {
  margin-top: 22rpx;
}

.medicine-card__updated {
  position: relative;
  z-index: 2;
}

.medicine-actions {
  margin-top: 22rpx;
}

.medicine-action {
  flex: 1;
  min-width: 0;
  height: 62rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
}

.medicine-action--muted {
  color: var(--text-secondary);
}

.medicine-overlay {
  position: fixed;
  inset: 0;
  z-index: 130;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(74, 46, 58, 0.22);
}

.medicine-sheet {
  width: 100%;
  padding: 38rpx 32rpx calc(42rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
}

.medicine-sheet__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 26rpx;
}

.medicine-sheet__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.medicine-sheet__close {
  width: 62rpx;
  height: 62rpx;
}

.medicine-sheet__hint,
.medicine-sheet__error {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 18rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.medicine-sheet__error {
  color: #c45a78;
}

.medicine-field {
  position: relative;
  z-index: 2;
  margin-bottom: 18rpx;
}

.medicine-field--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.medicine-field__label {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.medicine-field__input {
  width: 100%;
  height: 78rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 26rpx;
}

.medicine-sheet__submit {
  position: relative;
  z-index: 2;
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  margin-top: 22rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx 30rpx 30rpx 18rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
}

.medicine-sheet__submit[disabled] {
  opacity: 0.7;
}
</style>
