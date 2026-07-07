import { apiRequest } from './http'

export interface MedicineLastUpdatedByResponse {
  id: string
  nickname: string | null
}

export interface MedicineResponse {
  id: string
  name: string
  unitLabel: string
  baselineRemainingQuantity: number
  baselineDate: string
  dailyConsumptionQuantity: number
  unitsPerBox: number
  archivedAt: string | null
  lastUpdatedBy: MedicineLastUpdatedByResponse | null
  createdAt: string
  updatedAt: string
}

export interface CreateMedicineRequest {
  name: string
  unitLabel?: string
  baselineRemainingQuantity: number
  dailyConsumptionQuantity: number
  unitsPerBox: number
}

export interface UpdateMedicineRequest {
  name?: string
  unitLabel?: string
  baselineRemainingQuantity?: number
  dailyConsumptionQuantity?: number
  unitsPerBox?: number
}

export interface AdjustMedicineStockRequest {
  actualRemainingQuantity?: number
  addedBoxes?: number
  addedUnits?: number
}

export function listMedicines (token: string) {
  return apiRequest<MedicineResponse[]>({
    path: '/toolbox/medicines',
    token
  })
}

export function createMedicine (token: string, data: CreateMedicineRequest) {
  return apiRequest<MedicineResponse>({
    path: '/toolbox/medicines',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function updateMedicine (token: string, medicineId: string, data: UpdateMedicineRequest) {
  return apiRequest<MedicineResponse>({
    path: `/toolbox/medicines/${medicineId}`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function adjustMedicineStock (token: string, medicineId: string, data: AdjustMedicineStockRequest) {
  return apiRequest<MedicineResponse>({
    path: `/toolbox/medicines/${medicineId}/adjust-stock`,
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function archiveMedicine (token: string, medicineId: string) {
  return apiRequest<MedicineResponse>({
    path: `/toolbox/medicines/${medicineId}/archive`,
    method: 'POST',
    token
  })
}
