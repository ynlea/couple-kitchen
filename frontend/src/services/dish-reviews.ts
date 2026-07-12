import { apiRequest } from './http'
import type {
  DishReview,
  DishReviewInput,
  DishReviewPage,
  DishReviewRating,
  DishReviewSummary
} from '../types/dish-review'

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

export function getDishReviewSummary (
  token: string,
  dishId: string,
  recentLimit = 3
) {
  return apiRequest<DishReviewSummary>({
    path: `/dish-reviews/dishes/${encodeURIComponent(dishId)}/summary?recentLimit=${recentLimit}`,
    token
  })
}

export interface ListDishReviewPageOptions {
  limit?: number
  cursor?: string | null
  rating?: DishReviewRating | null
}

export function listDishReviewPage (
  token: string,
  dishId: string,
  options: ListDishReviewPageOptions = {}
) {
  const query = [`limit=${options.limit ?? 20}`]
  if (options.cursor) query.push(`cursor=${encodeURIComponent(options.cursor)}`)
  if (options.rating) query.push(`rating=${encodeURIComponent(options.rating)}`)

  return apiRequest<DishReviewPage>({
    path: `/dish-reviews/dishes/${encodeURIComponent(dishId)}/page?${query.join('&')}`,
    token
  })
}
