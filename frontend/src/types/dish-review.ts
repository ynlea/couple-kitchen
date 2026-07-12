export type DishReviewRating = 'like' | 'normal' | 'adjust'

export interface DishReview {
  id: string
  orderId: string
  orderItemId: string
  dishId: string
  dishName: string
  dishImageUrl?: string | null
  quantity: number
  photoObjectKey?: string | null
  photoUrl?: string | null
  rating?: DishReviewRating | null
  note?: string | null
  createdAt: string
  updatedAt: string
}

export interface DishReviewInput {
  orderItemId: string
  photoObjectKey?: string | null
  rating?: DishReviewRating | null
  note?: string | null
}

export interface DishReviewSummaryCounts {
  total: number
  like: number
  normal: number
  adjust: number
}

export interface DishReviewSummary {
  summary: DishReviewSummaryCounts
  recent: DishReview[]
}

export interface DishReviewPage {
  items: DishReview[]
  nextCursor: string | null
  hasMore: boolean
}

export function isDishReviewRating (value: unknown): value is DishReviewRating {
  return value === 'like' || value === 'normal' || value === 'adjust'
}

export function hasDishReviewContent (
  value: Pick<DishReviewInput, 'photoObjectKey' | 'rating' | 'note'>
) {
  return Boolean(value.photoObjectKey || value.rating || value.note?.trim())
}

export function isDishReview (value: unknown): value is DishReview {
  if (!value || typeof value !== 'object') return false

  const review = value as Partial<DishReview>
  return typeof review.id === 'string' &&
    typeof review.orderId === 'string' &&
    typeof review.orderItemId === 'string' &&
    typeof review.dishId === 'string' &&
    typeof review.dishName === 'string' &&
    (typeof review.dishImageUrl === 'undefined' || review.dishImageUrl === null || typeof review.dishImageUrl === 'string') &&
    typeof review.quantity === 'number' &&
    review.quantity > 0 &&
    (typeof review.photoObjectKey === 'undefined' || review.photoObjectKey === null || typeof review.photoObjectKey === 'string') &&
    (typeof review.photoUrl === 'undefined' || review.photoUrl === null || typeof review.photoUrl === 'string') &&
    (typeof review.rating === 'undefined' || review.rating === null || isDishReviewRating(review.rating)) &&
    (typeof review.note === 'undefined' || review.note === null || typeof review.note === 'string') &&
    typeof review.createdAt === 'string' &&
    typeof review.updatedAt === 'string' &&
    Boolean(review.photoObjectKey || review.photoUrl || review.rating || review.note?.trim())
}
