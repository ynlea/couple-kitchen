import { apiRequest } from './http'
import type { DishCategory } from '../types/dish'

export type MenuCategoryResponse = DishCategory

export function getMenuCategories (token: string) {
  return apiRequest<MenuCategoryResponse[]>({
    path: '/menu/categories',
    token
  })
}
