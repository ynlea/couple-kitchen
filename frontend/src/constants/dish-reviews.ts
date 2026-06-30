import type { DishReviewRating } from '../types/dish-review'

export interface DishReviewRatingOption {
  value: DishReviewRating
  label: string
  hint: string
}

export const DISH_REVIEW_RATING_OPTIONS: DishReviewRatingOption[] = [
  {
    value: 'like',
    label: '喜欢',
    hint: '下次还想吃'
  },
  {
    value: 'normal',
    label: '一般',
    hint: '可以保留'
  },
  {
    value: 'adjust',
    label: '下次调整',
    hint: '记个小改法'
  }
]

export const DISH_REVIEW_RATING_LABELS: Record<DishReviewRating, string> = {
  like: '喜欢',
  normal: '一般',
  adjust: '下次调整'
}
