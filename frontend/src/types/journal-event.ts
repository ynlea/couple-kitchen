export type JournalEventKind = 'order_completed' | 'review_saved' | 'wish_completed' | 'anniversary'
export type JournalEventSourceType = 'order' | 'review' | 'wish' | 'anniversary_occurrence'
export type JournalReactionType = 'heart' | 'star' | 'flower'

export interface JournalSupplementImage {
  objectKey: string
  url: string
  sortOrder: number
}

export interface JournalSupplement {
  id: string
  authorUserId: string
  note: string | null
  images: JournalSupplementImage[]
  createdAt: string
  updatedAt: string
}

export interface JournalReactionSummary {
  type: JournalReactionType
  count: number
  selectedByCurrentUser: boolean
}

export interface JournalEvent {
  id: string
  kind: JournalEventKind
  sourceType: JournalEventSourceType
  sourceId: string
  occurredAt: string
  title: string
  summary: string | null
  payload: Record<string, unknown>
  supplements: JournalSupplement[]
  reactions: JournalReactionSummary[]
}

export interface JournalEventPage {
  items: JournalEvent[]
  nextCursor: string | null
  hasMore: boolean
}

export type JournalEventFilter = JournalEventKind | null

export const JOURNAL_EVENT_FILTERS: Array<{
  key: JournalEventFilter
  label: string
}> = [
  { key: null, label: '全部' },
  { key: 'order_completed', label: '点餐' },
  { key: 'review_saved', label: '评价' },
  { key: 'wish_completed', label: '愿望' },
  { key: 'anniversary', label: '纪念日' }
]
