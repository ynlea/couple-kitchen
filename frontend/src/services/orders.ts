import { apiRequest } from './http'
import type { DishReviewResponse } from './dish-reviews'
import type { RuntimeOrderStatus } from '../types/order'

export type OrderListScope = 'active' | 'history' | 'all'

export interface CreateOrderItemRequest {
  dishId: string
  quantity: number
  name?: string
  imageUrl?: string
}

export interface CreateOrderRequest {
  items: CreateOrderItemRequest[]
  mealLabel?: string
  note?: string
}

export interface OrderItemResponse {
  id: string
  dishId: string
  name: string
  imageUrl: string | null
  quantity: number
  unitPrice: number
  review: DishReviewResponse | null
}

export interface OrderResponse {
  id: string
  createdAt: string
  submittedAt: string
  mealLabel: string
  status: RuntimeOrderStatus
  note: string | null
  totalPrice: number
  items: OrderItemResponse[]
}

export interface ListOrdersOptions {
  scope?: OrderListScope
  status?: RuntimeOrderStatus
}

export function createOrder (
  token: string,
  data: CreateOrderRequest
) {
  return apiRequest<OrderResponse>({
    path: '/orders',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function listOrders (
  token: string,
  options: ListOrdersOptions = {}
) {
  return apiRequest<OrderResponse[]>({
    path: buildOrdersPath(options),
    token
  })
}

export function getOrder (
  token: string,
  orderId: string
) {
  return apiRequest<OrderResponse>({
    path: `/orders/${orderId}`,
    token
  })
}

export function cancelOrder (
  token: string,
  orderId: string
) {
  return apiRequest<OrderResponse>({
    path: `/orders/${orderId}/cancel`,
    method: 'POST',
    token
  })
}

export function advanceOrder (
  token: string,
  orderId: string
) {
  return apiRequest<OrderResponse>({
    path: `/orders/${orderId}/advance`,
    method: 'POST',
    token
  })
}

export function updateOrderStatus (
  token: string,
  orderId: string,
  status: RuntimeOrderStatus
) {
  return apiRequest<OrderResponse>({
    path: `/orders/${orderId}/status`,
    method: 'PATCH',
    token,
    data: { status }
  })
}

function buildOrdersPath (options: ListOrdersOptions) {
  const params: string[] = []

  if (options.scope) {
    params.push(`scope=${encodeURIComponent(options.scope)}`)
  }

  if (options.status) {
    params.push(`status=${encodeURIComponent(options.status)}`)
  }

  return params.length > 0 ? `/orders?${params.join('&')}` : '/orders'
}
