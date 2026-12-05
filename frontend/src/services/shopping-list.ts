import { apiRequest } from './http'
import type {
  ImportShoppingListItemInput,
  IngredientCategory,
  PreviewShoppingListResponse,
  ShoppingListItem,
  ShoppingListResponse
} from '../types/recipe'

export function getShoppingList (token: string) {
  return apiRequest<ShoppingListResponse>({
    path: '/shopping-list',
    token
  })
}

export function previewShoppingListImport (
  token: string,
  payload: { orderId?: string; dishId?: string; servings?: number }
) {
  return apiRequest<PreviewShoppingListResponse>({
    path: '/shopping-list/preview',
    method: 'POST',
    token,
    data: payload as unknown as Record<string, unknown>
  })
}

export function importShoppingListItems (
  token: string,
  items: ImportShoppingListItemInput[]
) {
  return apiRequest<ShoppingListResponse>({
    path: '/shopping-list/import',
    method: 'POST',
    token,
    data: { items } as unknown as Record<string, unknown>
  })
}

export function createManualShoppingListItem (
  token: string,
  payload: {
    name: string
    category?: IngredientCategory
    quantity?: number | null
    unit?: string | null
    quantityText?: string | null
    note?: string | null
  }
) {
  return apiRequest<ShoppingListItem>({
    path: '/shopping-list/items',
    method: 'POST',
    token,
    data: payload as unknown as Record<string, unknown>
  })
}

export function updateShoppingListItem (
  token: string,
  itemId: string,
  payload: {
    name?: string
    category?: IngredientCategory
    quantity?: number | null
    unit?: string | null
    quantityText?: string | null
    note?: string | null
    isChecked?: boolean
  }
) {
  return apiRequest<ShoppingListItem>({
    path: `/shopping-list/items/${encodeURIComponent(itemId)}`,
    method: 'PATCH',
    token,
    data: payload as unknown as Record<string, unknown>
  })
}

export function deleteShoppingListItem (token: string, itemId: string) {
  return apiRequest<{ deleted: boolean }>({
    path: `/shopping-list/items/${encodeURIComponent(itemId)}`,
    method: 'DELETE',
    token
  })
}

export function clearCheckedShoppingList (token: string) {
  return apiRequest<ShoppingListResponse>({
    path: '/shopping-list/clear-checked',
    method: 'POST',
    token
  })
}
