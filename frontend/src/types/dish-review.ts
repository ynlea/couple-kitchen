export type DishReviewRating = 'like' | 'normal' | 'adjust'

export interface DishReview {
  id: string
  orderId: string
  orderItemId: string
  dishId: string
  dishName: string
  dishImageUrl?: string
  quantity: number
  photoPath?: string
  rating?: DishReviewRating
  note?: string
  createdAt: string
  updatedAt: string
}

export interface DishReviewInput {
  orderId: string
  orderItemId: string
  dishId: string
  dishName: string
  dishImageUrl?: string
  quantity: number
  photoPath?: string
  rating?: DishReviewRating
  note?: string
}
