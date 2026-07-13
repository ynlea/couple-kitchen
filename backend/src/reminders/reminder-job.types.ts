export const REMINDER_QUEUE = {
  fire: 'reminder-fire',
  planner: 'reminder-planner',
  reconcile: 'reminder-reconcile'
} as const

export const REMINDER_FIRE_JOB = {
  coupleNote: 'couple_note',
  anniversary: 'anniversary',
  healthCycle: 'health_cycle',
  medicine: 'medicine'
} as const

export const DEFAULT_REMINDER_TIME = '09:00'
export const PLANNER_HORIZON_MS = 48 * 60 * 60 * 1000
export const PLANNER_EVERY_MS = 60 * 60 * 1000
export const RECONCILE_EVERY_MS = 12 * 60 * 1000

export type CoupleNoteFirePayload = {
  noteId: string
  userId: string
  householdId: string
  remindDate: string
  remindTime: string
}

export type AnniversaryFirePayload = {
  anniversaryId: string
  userId: string
  householdId: string
  occurrenceDate: string
  offsetDays: number
  eventDate: string
  title: string
  category: string
}

export type HealthCycleFirePayload = {
  householdId: string
  userId: string
  nextPeriodStart: string
  offsetDays: number
}

export type MedicineFirePayload = {
  medicineId: string
  userId: string
  householdId: string
  baselineDate: string
  threshold: number
  medicineName: string
  remainingQuantity: number
  purchaseQuantity: number
  estimatedDaysRemaining: number
}

export type ReminderFirePayload =
  | CoupleNoteFirePayload
  | AnniversaryFirePayload
  | HealthCycleFirePayload
  | MedicineFirePayload
