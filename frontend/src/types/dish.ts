import type { DishRecipe, LatestAdjustReview } from './recipe'

export interface Dish {
  id: string
  name: string
  description: string
  imageUrl: string
  tags: string[]
  hasRecipe?: boolean
  totalMinutes?: number | null
  ingredientNames?: string[]
}

export interface DishImage {
  id: string
  imageUrl: string
  sortOrder: number
}

export interface DishDetail extends Dish {
  images: DishImage[]
  recipe?: DishRecipe | null
  latestAdjustReview?: LatestAdjustReview | null
}

export interface DishCategory {
  id: string
  name: string
  dishes: Dish[]
}
