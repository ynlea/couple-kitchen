import { apiRequest } from './http'
import type {
  AdminDishRecipeEnvelope,
  DishRecipe,
  OrderCookingPack,
  UpsertDishRecipePayload
} from '../types/recipe'

export function getAdminDishRecipe (token: string, dishId: string) {
  return apiRequest<AdminDishRecipeEnvelope>({
    path: `/admin/menu/dishes/${encodeURIComponent(dishId)}/recipe`,
    token
  })
}

export function upsertAdminDishRecipe (
  token: string,
  dishId: string,
  payload: UpsertDishRecipePayload
) {
  return apiRequest<DishRecipe>({
    path: `/admin/menu/dishes/${encodeURIComponent(dishId)}/recipe`,
    method: 'PUT',
    token,
    data: payload as unknown as Record<string, unknown>
  })
}

export function deleteAdminDishRecipe (token: string, dishId: string) {
  return apiRequest<{ deleted: boolean }>({
    path: `/admin/menu/dishes/${encodeURIComponent(dishId)}/recipe`,
    method: 'DELETE',
    token
  })
}

export function getOrderCookingPack (token: string, orderId: string) {
  return apiRequest<OrderCookingPack>({
    path: `/orders/${encodeURIComponent(orderId)}/cooking-pack`,
    token
  })
}
