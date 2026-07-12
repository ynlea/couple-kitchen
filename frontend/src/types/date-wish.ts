export type DateWishStatus = 'idea' | 'planned' | 'completed' | 'archived'

export interface DateWish {
  id: string
  title: string
  description: string | null
  category: string
  budgetLevel: string | null
  timeFrame: string | null
  status: DateWishStatus
  sortOrder: number
  version: number
  createdByUserId: string
  lastUpdatedByUserId: string
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface DateWishInput {
  title: string
  description?: string | null
  category: string
  budgetLevel?: string | null
  timeFrame?: string | null
}
