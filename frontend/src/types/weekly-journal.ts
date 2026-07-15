import type { JournalEvent } from './journal-event'

export interface WeeklyStats {
  events: number
  orders: number
  reviews: number
  wishes: number
  photos: number
  reactions: number
}

export interface WeeklySnapshotEvent {
  id: string
  kind: string
  title: string
  summary: string | null
  occurredAt: string
}

export interface WeeklySnapshot {
  version: number
  weekStart: string
  weekEnd: string
  timezone: string
  stats: WeeklyStats
  events: WeeklySnapshotEvent[]
}

export interface WeeklyReflection {
  id: string
  userId: string
  mood: string | null
  note: string | null
  updatedAt: string
}

export interface WeeklyJournal {
  id: string
  weekStartDate: string
  weekEndDate: string
  timezone: string
  snapshot: WeeklySnapshot
  eventCount: number
  orderCount: number
  reviewCount: number
  photoCount: number
  wishCount: number
  frozenAt: string
  reflections: WeeklyReflection[]
}

export interface WeeklyJournalPage {
  items: WeeklyJournal[]
  nextCursor: string | null
  hasMore: boolean
}

export type WeeklyJournalStatus = 'current' | 'frozen'

export interface WeeklyJournalEventsResponse {
  journalId: string | null
  weekStart: string
  weekEnd: string
  timezone: string
  status: WeeklyJournalStatus
  stats: WeeklyStats
  reflections: WeeklyReflection[]
  events: JournalEvent[]
  hasMore: boolean
  nextCursor: string | null
}
