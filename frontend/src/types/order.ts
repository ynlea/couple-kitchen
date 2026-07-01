import type { DishReview } from './dish-review'

export type OrderStatus = 'pending' | 'cooking' | 'done' | 'cancelled'
export type KitchenStatus = 'pending' | 'cooking' | 'done'
export type RuntimeOrderStatus = KitchenStatus | 'cancelled'

export interface OrderItem {
  id: string
  name: string
  quantity: number
}

export interface ActiveOrder {
  id: string
  submittedAt: string
  mealLabel: string
  status: Exclude<OrderStatus, 'cancelled'>
  note?: string
  items: OrderItem[]
  totalPrice: number
}

export interface HistoryOrder {
  id: string
  day: string
  month: string
  summary: string
  meta: string
  status: 'done' | 'cancelled'
}

export interface KitchenOrder {
  id: string
  time: string
  items: string[]
  note?: string
}

export interface RuntimeOrderItem {
  id: string
  dishId: string
  name: string
  imageUrl?: string
  quantity: number
  unitPrice?: number
  review?: DishReview | null
}

export interface RuntimeOrder {
  id: string
  createdAt: string
  submittedAt: string
  mealLabel: string
  status: RuntimeOrderStatus
  note?: string
  items: RuntimeOrderItem[]
  totalPrice: number
}
