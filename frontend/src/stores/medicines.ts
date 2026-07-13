import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  adjustMedicineStock as adjustMedicineStockRequest,
  archiveMedicine as archiveMedicineRequest,
  createMedicine as createMedicineRequest,
  getMedicineCalculator,
  updateMedicine as updateMedicineRequest
} from '../services/medicines'
import type {
  AdjustMedicineStockRequest,
  CreateMedicineRequest,
  MedicineCalculationResponse,
  MedicineCalculatorContext,
  MedicineCalculatorItem,
  MedicineCalculatorSummary,
  MedicineCalculatorResponse,
  UpdateMedicineRequest
} from '../services/medicines'
import { useAuthStore } from './auth'
import { CACHE_STALE_TIME } from '../constants/cache'
import { createKeyedResourceCache } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'

const DEFAULT_TARGET_DAYS = 30

export interface MedicineView extends Omit<MedicineCalculatorItem, 'calculation'>, MedicineCalculationResponse {}

export interface MedicinePurchasePlanItem {
  id: string
  name: string
  unitLabel: string
  dailyConsumptionQuantity: number
  estimatedRemainingQuantity: number
  unitsPerBox: number
  boxesToBuy: number
  isLowStock: boolean
  imageUrl: string | null
  updatedAt: string
}

export const useMedicineStore = defineStore('medicines', () => {
  const calculatorCache = createKeyedResourceCache<number, MedicineCalculatorResponse>({
    staleTimeMs: CACHE_STALE_TIME.medicines,
    debugKey: 'medicine-calculator'
  }, days => String(days))
  const medicines = ref<MedicineCalculatorItem[]>([])
  const calculationContext = ref<MedicineCalculatorContext | null>(null)
  const calculatorSummary = ref<MedicineCalculatorSummary | null>(null)
  const targetDays = ref(DEFAULT_TARGET_DAYS)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const lastError = ref<string | null>(null)

  const medicineViews = computed<MedicineView[]>(() => {
    return medicines.value.map(medicine => {
      const { calculation, ...medicineFields } = medicine
      return {
        ...medicineFields,
        ...calculation
      }
    })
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
      boxesToBuy: medicine.boxesToBuy,
      isLowStock: medicine.isLowStock,
      imageUrl: medicine.imageUrl,
      updatedAt: medicine.updatedAt
    })).sort((current, next) => {
      if (current.boxesToBuy > 0 && next.boxesToBuy === 0) return -1
      if (current.boxesToBuy === 0 && next.boxesToBuy > 0) return 1
      return next.boxesToBuy - current.boxesToBuy
    })
  })
  const purchasePlanSummary = computed(() => ({
    targetDays: calculationContext.value?.targetDays ?? targetDays.value,
    totalMedicines: calculatorSummary.value?.total ?? 0,
    purchaseNeeded: calculatorSummary.value?.purchaseNeeded ?? 0,
    totalBoxes: calculatorSummary.value?.totalBoxes ?? 0
  }))
  const summary = computed(() => ({
    total: calculatorSummary.value?.total ?? 0,
    lowStock: calculatorSummary.value?.lowStock ?? 0,
    purchaseNeeded: calculatorSummary.value?.purchaseNeeded ?? 0
  }))

  async function loadMedicines (options: EnsureResourceOptions = {}) {
    isLoading.value = true
    lastError.value = null
    try {
      const days = targetDays.value
      const resource = calculatorCache.get(days)
      await resource.ensure(async () => getMedicineCalculator(await requireAccessToken(), days), options)
      const calculator = resource.data.value
      if (!calculator) return medicineViews.value
      calculationContext.value = calculator.calculationContext
      calculatorSummary.value = calculator.summary
      medicines.value = calculator.list
      return medicineViews.value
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
      calculatorCache.invalidateAll()
      await loadMedicines({ force: true })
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
      calculatorCache.invalidateAll()
      await loadMedicines({ force: true })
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
      calculatorCache.invalidateAll()
      await loadMedicines({ force: true })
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
      calculatorCache.invalidateAll()
      await loadMedicines({ force: true })
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  registerSessionResource(() => {
    calculatorCache.clear()
    medicines.value = []
    calculationContext.value = null
    calculatorSummary.value = null
    lastError.value = null
  })

  function setTargetDays (value: number) {
    const nextTargetDays = Number.isFinite(value) && value > 0
      ? Math.min(999, Math.max(1, Math.round(value)))
      : DEFAULT_TARGET_DAYS
    if (targetDays.value === nextTargetDays) return
    targetDays.value = nextTargetDays
    void loadMedicines().catch(() => undefined)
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
    calculationContext,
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

export function formatQuantity (value: number) {
  if (!Number.isFinite(value)) return '0'
  return String(roundQuantity(value)).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

function roundQuantity (value: number) {
  return Math.round(value * 100) / 100
}
