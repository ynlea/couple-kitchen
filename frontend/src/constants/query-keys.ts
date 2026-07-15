import type { CoupleNoteCategory } from '../types/couple-note'
import type { DateWishStatus } from '../types/date-wish'

export const QUERY_PREFIX = {
  wishes: 'journal:wishes:',
  anniversaries: 'journal:anniversaries',
  notes: 'journal:notes:',
  weekly: 'journal:weekly',
  memoryExports: 'journal:memory-exports',
  notificationPreferences: 'notifications:preferences'
} as const

export const queryKeys = {
  wishes: (status: DateWishStatus | null, search: string) =>
    `${QUERY_PREFIX.wishes}${status ?? 'all'}:${normalizeSearch(search)}`,
  anniversaries: () => QUERY_PREFIX.anniversaries,
  notes: (category: CoupleNoteCategory | null, search: string) =>
    `${QUERY_PREFIX.notes}${category ?? 'all'}:${normalizeSearch(search)}`,
  weekly: () => QUERY_PREFIX.weekly,
  weeklyDetail: (key: string) => `${QUERY_PREFIX.weekly}:detail:${key}`,
  memoryExports: () => QUERY_PREFIX.memoryExports,
  notificationPreferences: () => QUERY_PREFIX.notificationPreferences
} as const

function normalizeSearch (value: string) {
  return encodeURIComponent(value.trim().toLocaleLowerCase())
}
