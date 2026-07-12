import { apiRequest } from './http'
import type { DishCategory, DishDetail } from '../types/dish'

export type MenuCategoryResponse = DishCategory

export function getMenuCategories (token: string) {
  return apiRequest<MenuCategoryResponse[]>({
    path: '/menu/categories',
    token
  })
}

export function getMenuDishDetail (token: string, dishId: string) {
  return apiRequest<DishDetail>({
    path: `/menu/dishes/${encodeURIComponent(dishId)}`,
    token
  })
}
