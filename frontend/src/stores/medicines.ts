import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  adjustMedicineStock as adjustMedicineStockRequest,
  archiveMedicine as archiveMedicineRequest,
  createMedicine as createMedicineRequest,
  listMedicines,
  updateMedicine as updateMedicineRequest
} from '../services/medicines'
import type {
  AdjustMedicineStockRequest,
  CreateMedicineRequest,
  MedicineResponse,
  UpdateMedicineRequest
} from '../services/medicines'
import { useAuthStore } from './auth'

const LOW_STOCK_DAYS = 7
const DEFAULT_TARGET_DAYS = 30
const MILLISECONDS_PER_DAY = 86400000

export interface MedicineCalculation {
  estimatedRemainingQuantity: number
  estimatedDaysRemaining: number
  unitsNeededForTarget: number
  boxesToBuy: number
  isLowStock: boolean
}

export interface MedicineView extends MedicineResponse, MedicineCalculation {}

export interface MedicinePurchasePlanItem {
  id: string
  name: string
  unitLabel: string
  dailyConsumptionQuantity: number
  estimatedRemainingQuantity: number
  unitsPerBox: number
  unitsNeededForTarget: number
  boxesToBuy: number
  isLowStock: boolean
}

export const useMedicineStore = defineStore('medicines', () => {
  const medicines = ref<MedicineResponse[]>([])
  const targetDays = ref(DEFAULT_TARGET_DAYS)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastError = ref<string | null>(null)

  const medicineViews = computed<MedicineView[]>(() => {
    return medicines.value.map(medicine => ({
      ...medicine,
      ...calculateMedicine(medicine, targetDays.value)
    }))
  })
  const lowStockMedicines = computed(() => medicineViews.value.filter(medicine => medicine.isLowStock))
  const purchaseNeededMedicines = computed(() => medicineViews.value.filter(medicine => medicine.boxesToBuy > 0))
  const purchasePlanItems = computed<MedicinePurchasePlanItem[]>(() => {
    return medicineViews.value.map(medicine => ({
      id: medicine.id,
      name: medicine.name,
      unitLabel: medicine.unitLabel,
      dailyConsumptionQuantity: medicine.dailyConsumptionQuantity,
      estimatedRemainingQuantity: medicine.estimatedRemainingQuantity,
      unitsPerBox: medicine.unitsPerBox,
      unitsNeededForTarget: medicine.unitsNeededForTarget,
      boxesToBuy: medicine.boxesToBuy,
      isLowStock: medicine.isLowStock
    })).sort((current, next) => {
      if (current.boxesToBuy > 0 && next.boxesToBuy === 0) return -1
      if (current.boxesToBuy === 0 && next.boxesToBuy > 0) return 1
      return next.boxesToBuy - current.boxesToBuy
    })
  })
  const purchasePlanSummary = computed(() => ({
    targetDays: targetDays.value,
    totalMedicines: purchasePlanItems.value.length,
    purchaseNeeded: purchasePlanItems.value.filter(item => item.boxesToBuy > 0).length,
    totalBoxes: purchasePlanItems.value.reduce((total, item) => total + item.boxesToBuy, 0)
  }))
  const summary = computed(() => ({
    total: medicineViews.value.length,
    lowStock: lowStockMedicines.value.length,
    purchaseNeeded: purchaseNeededMedicines.value.length
  }))

  async function loadMedicines () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      medicines.value = await listMedicines(token)
      return medicines.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function createMedicine (data: CreateMedicineRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const medicine = await createMedicineRequest(token, data)
      upsertMedicine(medicine)
      return medicine
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function updateMedicine (medicineId: string, data: UpdateMedicineRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const medicine = await updateMedicineRequest(token, medicineId, data)
      upsertMedicine(medicine)
      return medicine
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function adjustMedicineStock (medicineId: string, data: AdjustMedicineStockRequest) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const medicine = await adjustMedicineStockRequest(token, medicineId, data)
      upsertMedicine(medicine)
      return medicine
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  async function archiveMedicine (medicineId: string) {
    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      await archiveMedicineRequest(token, medicineId)
      medicines.value = medicines.value.filter(medicine => medicine.id !== medicineId)
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  function setTargetDays (value: number) {
    targetDays.value = Number.isFinite(value) && value > 0 ? Math.min(999, Math.max(1, Math.round(value))) : DEFAULT_TARGET_DAYS
  }

  function upsertMedicine (medicine: MedicineResponse) {
    const existingIndex = medicines.value.findIndex(item => item.id === medicine.id)

    if (existingIndex >= 0) {
      medicines.value = medicines.value.map(item => item.id === medicine.id ? medicine : item)
    } else {
      medicines.value = [medicine, ...medicines.value]
    }
  }

  async function requireAccessToken () {
    const authStore = useAuthStore()

    if (!authStore.accessToken) {
      await authStore.bootstrap()
    }

    if (!authStore.accessToken) {
      throw new Error('Authentication is required.')
    }

    return authStore.accessToken
  }

  function getErrorMessage (error: unknown) {
    return error instanceof Error ? error.message : 'Request failed.'
  }

  return {
    medicines,
    medicineViews,
    lowStockMedicines,
    purchaseNeededMedicines,
    purchasePlanItems,
    purchasePlanSummary,
    summary,
    targetDays,
    isLoading,
    isSaving,
    lastError,
    loadMedicines,
    createMedicine,
    updateMedicine,
    adjustMedicineStock,
    archiveMedicine,
    setTargetDays
  }
})

export function calculateMedicine (medicine: MedicineResponse, targetDays: number): MedicineCalculation {
  const elapsedDays = getElapsedCalendarDays(medicine.baselineDate)
  const estimatedRemainingQuantity = roundQuantity(Math.max(
    0,
    medicine.baselineRemainingQuantity - (elapsedDays * medicine.dailyConsumptionQuantity)
  ))
  const estimatedDaysRemaining = medicine.dailyConsumptionQuantity > 0
    ? roundQuantity(estimatedRemainingQuantity / medicine.dailyConsumptionQuantity)
    : 0
  const unitsNeededForTarget = roundQuantity(Math.max(
    0,
    (targetDays * medicine.dailyConsumptionQuantity) - estimatedRemainingQuantity
  ))
  const boxesToBuy = medicine.unitsPerBox > 0 ? Math.ceil(unitsNeededForTarget / medicine.unitsPerBox) : 0

  return {
    estimatedRemainingQuantity,
    estimatedDaysRemaining,
    unitsNeededForTarget,
    boxesToBuy,
    isLowStock: estimatedDaysRemaining <= LOW_STOCK_DAYS
  }
}

export function formatQuantity (value: number) {
  if (!Number.isFinite(value)) return '0'
  return String(roundQuantity(value)).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

function getElapsedCalendarDays (baselineDate: string) {
  const baseline = startOfLocalDay(new Date(baselineDate))
  const today = startOfLocalDay(new Date())
  return Math.max(0, Math.floor((today.getTime() - baseline.getTime()) / MILLISECONDS_PER_DAY))
}

function startOfLocalDay (date: Date) {
  const nextDate = new Date(date)
  nextDate.setHours(0, 0, 0, 0)
  return nextDate
}

function roundQuantity (value: number) {
  return Math.round(value * 100) / 100
}
