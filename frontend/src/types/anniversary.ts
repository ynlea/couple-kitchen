export type AnniversaryRecurrence = 'once' | 'yearly'
export interface Anniversary {
  id: string; title: string; description: string | null; category: string; eventDate: string
  recurrence: AnniversaryRecurrence; reminderOffsets: number[]; reminderEnabled: boolean; version: number
  daysSince: number; nextOccurrenceDate: string; daysUntil: number; createdAt: string; updatedAt: string
}
export interface AnniversaryInput { title: string; description?: string | null; category: string; eventDate: string; recurrence: AnniversaryRecurrence; reminderOffsets: number[]; reminderEnabled: boolean }
