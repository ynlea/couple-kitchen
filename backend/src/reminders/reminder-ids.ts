import {
  DEFAULT_REMINDER_TIME,
  REMINDER_FIRE_JOB
} from './reminder-job.types'

export function delayFromFireAt (fireAt: Date, now = new Date()) {
  return Math.max(0, fireAt.getTime() - now.getTime())
}

export function coupleNoteFireJobId (
  noteId: string,
  remindDate: string,
  remindTime: string,
  userId: string
) {
  return `fire:couple_note:${noteId}:${remindDate}:${remindTime}:${userId}`
}

export function anniversaryFireJobId (
  anniversaryId: string,
  occurrenceDate: string,
  offsetDays: number,
  userId: string
) {
  return `fire:anniversary:${anniversaryId}:${occurrenceDate}:${offsetDays}:${userId}`
}

export function healthCycleFireJobId (
  householdId: string,
  nextPeriodStart: string,
  offsetDays: number,
  userId: string
) {
  return `fire:health_cycle:${householdId}:${nextPeriodStart}:${offsetDays}:${userId}`
}

export function medicineFireJobId (
  medicineId: string,
  baselineDate: string,
  threshold: number,
  userId: string
) {
  return `fire:medicine:${medicineId}:${baselineDate}:${threshold}:${userId}`
}

export function coupleNoteDedupeKey (
  noteId: string,
  remindDate: string,
  remindTime: string,
  userId: string
) {
  return `couple-note:${noteId}:${remindDate}:${remindTime}:${userId}`
}

export function anniversaryDedupeKey (
  anniversaryId: string,
  occurrenceDate: string,
  offsetDays: number
) {
  return `anniversary:${anniversaryId}:${occurrenceDate}:${offsetDays}`
}

export function healthCycleDedupeKey (
  householdId: string,
  nextPeriodStart: string,
  offsetDays: number
) {
  return `health-cycle:${householdId}:${nextPeriodStart}:${offsetDays}`
}

export function medicineDedupeKey (
  medicineId: string,
  baselineDate: string,
  threshold: number
) {
  return `medicine:${medicineId}:${baselineDate}:${threshold}`
}

export function normalizeRemindTime (remindTime: string | null | undefined) {
  return remindTime?.trim() || DEFAULT_REMINDER_TIME
}

export function fireJobNameForKind (kind: keyof typeof REMINDER_FIRE_JOB) {
  return REMINDER_FIRE_JOB[kind]
}
