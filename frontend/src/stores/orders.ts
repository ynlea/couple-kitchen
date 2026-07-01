import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ORDERS_STORAGE_KEY } from '../constants/storage'
import {
  advanceOrder as advanceOrderRequest,
  cancelOrder as cancelOrderRequest,
  createOrder,
  listOrders,
  updateOrderStatus
} from '../services/orders'
import { useAuthStore } from './auth'
import { useDishReviewStore } from './dish-reviews'
import type { CartItem } from './cart'
import type { DishReview } from '../types/dish-review'
import { isDishReview } from '../types/dish-review'
import type {
  KitchenStatus,
  RuntimeOrder,
  RuntimeOrderItem,
  RuntimeOrderStatus
} from '../types/order'
import type { OrderResponse } from '../services/orders'

const STATUS_FLOW: RuntimeOrderStatus[] = ['pending', 'cooking', 'done', 'cancelled']
const TERMINAL_STATUSES: RuntimeOrderStatus[] = ['done', 'cancelled']

function isRuntimeOrderItem (value: unknown): value is RuntimeOrderItem {
  if (!value || typeof value !== 'object') return false

  const item = value as Partial<RuntimeOrderItem>
  return typeof item.id === 'string' &&
    typeof item.dishId === 'string' &&
    typeof item.name === 'string' &&
    (typeof item.imageUrl === 'undefined' || typeof item.imageUrl === 'string') &&
    typeof item.quantity === 'number' &&
    item.quantity > 0 &&
    (typeof item.unitPrice === 'undefined' || typeof item.unitPrice === 'number') &&
    (typeof item.review === 'undefined' || item.review === null || isDishReview(item.review))
}

function isRuntimeOrderStatus (status: unknown): status is RuntimeOrderStatus {
  return STATUS_FLOW.includes(status as RuntimeOrderStatus)
}

function isRuntimeOrder (value: unknown): value is RuntimeOrder {
  if (!value || typeof value !== 'object') return false

  const order = value as Partial<RuntimeOrder>
  return typeof order.id === 'string' &&
    typeof order.createdAt === 'string' &&
    typeof order.submittedAt === 'string' &&
    typeof order.mealLabel === 'string' &&
    isRuntimeOrderStatus(order.status) &&
    Array.isArray(order.items) &&
    order.items.every(isRuntimeOrderItem) &&
    typeof order.totalPrice === 'number'
}

function getInitialOrders (): RuntimeOrder[] {
  try {
    const stored = Taro.getStorageSync(ORDERS_STORAGE_KEY) as unknown
    if (!Array.isArray(stored)) return []
    return stored.filter(isRuntimeOrder)
  } catch (error) {
    console.warn('Failed to read orders.', error)
    return []
  }
}

function toCreateOrderItems (cartItems: CartItem[]) {
  return cartItems.map(item => ({
    dishId: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    quantity: item.quantity
  }))
}

function toRuntimeOrder (order: OrderResponse): RuntimeOrder {
  return {
    id: order.id,
    createdAt: order.createdAt,
    submittedAt: order.submittedAt,
    mealLabel: order.mealLabel,
    status: order.status,
    note: order.note ?? undefined,
    totalPrice: order.totalPrice,
    items: order.items.map(item => ({
      id: item.id,
      dishId: item.dishId,
      name: item.name,
      imageUrl: item.imageUrl ?? undefined,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      review: item.review
    }))
  }
}

export const useOrderStore = defineStore('orders', () => {
  const orders = ref<RuntimeOrder[]>(getInitialOrders())
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const lastError = ref<string | null>(null)

  const runtimeOrders = computed(() => orders.value)
  const activeOrders = computed(() => {
    return orders.value.filter(order => !TERMINAL_STATUSES.includes(order.status))
  })
  const completedOrders = computed(() => {
    return orders.value.filter(order => TERMINAL_STATUSES.includes(order.status))
  })
  const latestOrder = computed(() => activeOrders.value[0] ?? null)
  const kitchenOrders = computed<Record<KitchenStatus, RuntimeOrder[]>>(() => {
    return {
      pending: orders.value.filter(order => order.status === 'pending'),
      cooking: orders.value.filter(order => order.status === 'cooking'),
      done: orders.value.filter(order => order.status === 'done')
    }
  })
  const kitchenCounts = computed<Record<KitchenStatus, number>>(() => ({
    pending: kitchenOrders.value.pending.length,
    cooking: kitchenOrders.value.cooking.length,
    done: kitchenOrders.value.done.length
  }))

  async function loadOrders () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const response = await listOrders(token, { scope: 'all' })
      orders.value = response.map(toRuntimeOrder)
      syncDishReviews()
      persistOrders()
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function submitOrder (cartItems: CartItem[]) {
    const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
    if (totalCount <= 0) return null

    isSubmitting.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const response = await createOrder(token, {
        mealLabel: '今日点餐',
        items: toCreateOrderItems(cartItems)
      })
      const order = toRuntimeOrder(response)
      replaceOrder(order)
      return order
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateStatus (orderId: string, status: RuntimeOrderStatus) {
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const order = toRuntimeOrder(await updateOrderStatus(token, orderId, status))
      replaceOrder(order)
      return order
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    }
  }

  async function advanceOrder (orderId: string) {
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const order = toRuntimeOrder(await advanceOrderRequest(token, orderId))
      replaceOrder(order)
      return order
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    }
  }

  async function cancelOrder (orderId: string) {
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const order = toRuntimeOrder(await cancelOrderRequest(token, orderId))
      replaceOrder(order)
      return order
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    }
  }

  function replaceOrder (nextOrder: RuntimeOrder) {
    const existingIndex = orders.value.findIndex(order => order.id === nextOrder.id)

    if (existingIndex >= 0) {
      orders.value = orders.value.map(order => order.id === nextOrder.id ? nextOrder : order)
    } else {
      orders.value = [nextOrder, ...orders.value]
    }

    persistOrders()
    syncDishReviews()
  }

  function applyDishReview (review: DishReview) {
    orders.value = orders.value.map(order => {
      if (order.id !== review.orderId) return order

      return {
        ...order,
        items: order.items.map(item => {
          return item.id === review.orderItemId
            ? {
                ...item,
                review
              }
            : item
        })
      }
    })

    persistOrders()
    syncDishReviews()
  }

  function persistOrders () {
    Taro.setStorageSync(ORDERS_STORAGE_KEY, orders.value)
  }

  function syncDishReviews () {
    useDishReviewStore().syncReviewsFromOrders(orders.value)
  }

  async function requireAccessToken () {
    const authStore = useAuthStore()

    if (!authStore.accessToken) {
      await authStore.bootstrap()
    }

    if (!authStore.accessToken) {
      throw new Error('Authentication is required.')
    }

    return authStore.accessToken
  }

  function getErrorMessage (error: unknown) {
    return error instanceof Error ? error.message : 'Request failed.'
  }

  return {
    runtimeOrders,
    activeOrders,
    completedOrders,
    latestOrder,
    kitchenOrders,
    kitchenCounts,
    isLoading,
    isSubmitting,
    lastError,
    loadOrders,
    submitOrder,
    updateStatus,
    advanceOrder,
    cancelOrder,
    applyDishReview
  }
})
