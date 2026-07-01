import { apiRequest } from './http'
import type { DishReview, DishReviewInput } from '../types/dish-review'

export type DishReviewResponse = DishReview

export function upsertDishReview (
  token: string,
  input: DishReviewInput
) {
  const { orderItemId, ...data } = input
  return apiRequest<DishReviewResponse>({
    path: `/dish-reviews/order-items/${orderItemId}`,
    method: 'PUT',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function listDishReviewsForDish (
  token: string,
  dishId: string
) {
  return apiRequest<DishReviewResponse[]>({
    path: `/dish-reviews/dishes/${dishId}`,
    token
  })
}
