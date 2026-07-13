import { AnniversaryRecurrence, CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import {
  addCalendarDays,
  calendarDayDiff,
  getDateKeyYear,
  getLocalDateKey,
  yearlyOccurrenceKey,
  zonedDateTimeToUtc
} from '../common/utils/timezone-date'
import type { NotificationPreferenceRuntimeSettings } from '../notifications/notification-preferences.service'
import { DEFAULT_REMINDER_TIME } from './reminder-job.types'

export function nextAnniversaryOccurrence (
  eventKey: string,
  recurrence: AnniversaryRecurrence,
  today: string
) {
  if (recurrence === AnniversaryRecurrence.once) return eventKey
  const year = getDateKeyYear(today)
  const thisYear = yearlyOccurrenceKey(eventKey, year)
  return calendarDayDiff(today, thisYear) >= 0 ? thisYear : yearlyOccurrenceKey(eventKey, year + 1)
}

export function resolveNoteAudience (
  note: {
    authorUserId: string
    visibility: CoupleNoteVisibility
    remindAudience: CoupleNoteRemindAudience | null
  },
  memberUserIds: string[]
) {
  if (note.visibility === CoupleNoteVisibility.private || note.remindAudience !== CoupleNoteRemindAudience.both) {
    return [note.authorUserId]
  }
  return [...memberUserIds]
}

export function noteRelatedPerson (
  note: {
    visibility: CoupleNoteVisibility
    remindAudience: CoupleNoteRemindAudience | null
  }
) {
  return note.visibility === CoupleNoteVisibility.private || note.remindAudience !== CoupleNoteRemindAudience.both
    ? '自己'
    : '我们'
}

export function dayLevelFireAt (dateKey: string, timezone: string, time = DEFAULT_REMINDER_TIME) {
  return zonedDateTimeToUtc(dateKey, time, timezone)
}

export function fireDateForOffset (occurrenceDate: string, offsetDays: number) {
  return addCalendarDays(occurrenceDate, -offsetDays)
}

export function isWithinHorizon (fireAt: Date, now: Date, horizonMs: number) {
  const delta = fireAt.getTime() - now.getTime()
  return delta <= horizonMs
}

export function medicineFireAt (
  remainingDays: number,
  threshold: number,
  now: Date
) {
  const daysUntil = remainingDays - threshold
  if (daysUntil <= 0) return now
  return new Date(now.getTime() + daysUntil * 86_400_000)
}

export function periodTip (offsetDays: number) {
  return offsetDays === 0
    ? '今天可能是预计月经开始日，可以提前准备。'
    : `距离预计月经开始还有 ${offsetDays} 天，可以提前准备。`
}

export function getQuietHoursEndInstant (
  preference: Pick<NotificationPreferenceRuntimeSettings, 'quietHours'>,
  now: Date,
  timezone: string
) {
  const endMinutes = parseTimeMinutes(preference.quietHours.end)
  const local = getLocalParts(now, timezone)
  const endToday = zonedDateTimeToUtc(
    formatKey(local.year, local.month, local.day),
    formatTime(endMinutes),
    timezone
  )
  if (endToday.getTime() > now.getTime()) {
    return endToday
  }
  const tomorrow = addCalendarDays(formatKey(local.year, local.month, local.day), 1)
  return zonedDateTimeToUtc(tomorrow, formatTime(endMinutes), timezone)
}

function parseTimeMinutes (value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error(`Invalid quiet-hours time: ${value}`)
  return Number(match[1]) * 60 + Number(match[2])
}

function formatTime (minutes: number) {
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function getLocalParts (date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(item => item.type === type)?.value)
  return { year: value('year'), month: value('month'), day: value('day') }
}

function formatKey (year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function localToday (now: Date, timezone: string) {
  return getLocalDateKey(now, timezone)
}
