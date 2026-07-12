export type CoupleNoteVisibility = 'shared' | 'private'
export type CoupleNoteCategory = 'food' | 'gift' | 'size' | 'habit' | 'important' | 'other'

export interface CoupleNote {
  id: string
  authorUserId: string
  title: string
  content: string
  category: CoupleNoteCategory
  visibility: CoupleNoteVisibility
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export interface CoupleNoteInput {
  title: string
  content: string
  category: CoupleNoteCategory
  visibility: CoupleNoteVisibility
  pinned: boolean
}

export const COUPLE_NOTE_CATEGORIES: Array<{ key: CoupleNoteCategory; label: string }> = [
  { key: 'food', label: '饮食' }, { key: 'gift', label: '礼物' }, { key: 'size', label: '尺寸' },
  { key: 'habit', label: '习惯' }, { key: 'important', label: '重要信息' }, { key: 'other', label: '其他' }
]
