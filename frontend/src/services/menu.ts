import { apiRequest } from './http'
import type { DishCategory, DishDetail } from '../types/dish'

export type MenuCategoryResponse = DishCategory

export interface DishRecipeShareResponse {
  shareToken: string
  expiresAt: string
}

export interface SharedDishRecipeResponse extends DishDetail {
  expiresAt: string
  viewerScope: 'household' | 'preview'
}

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

export function createDishRecipeShare (token: string, dishId: string) {
  return apiRequest<DishRecipeShareResponse>({
    path: `/menu/dishes/${encodeURIComponent(dishId)}/recipe-share`,
    method: 'POST',
    token
  })
}

export function getSharedDishRecipe (shareToken: string, token?: string | null) {
  return apiRequest<SharedDishRecipeResponse>({
    path: `/menu/shared-recipes/${encodeURIComponent(shareToken)}`,
    token
  })
}
