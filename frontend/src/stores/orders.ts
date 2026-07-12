import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  advanceOrder as advanceOrderRequest,
  cancelOrder as cancelOrderRequest,
  createOrder,
  getOrder as getOrderRequest,
  listOrders,
  updateOrderStatus
} from '../services/orders'
import { useAuthStore } from './auth'
import { useDishReviewStore } from './dish-reviews'
import type { CartItem } from './cart'
import type { DishReview } from '../types/dish-review'
import type {
  KitchenStatus,
  RuntimeOrder,
  RuntimeOrderStatus
} from '../types/order'
import type { OrderResponse } from '../services/orders'
import { getMealLabelForDate } from '../utils/order-view'

const TERMINAL_STATUSES: RuntimeOrderStatus[] = ['done', 'cancelled']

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
  const orders = ref<RuntimeOrder[]>([])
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
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function loadOrder (orderId: string) {
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const order = toRuntimeOrder(await getOrderRequest(token, orderId))
      replaceOrder(order)
      return order
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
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
        mealLabel: getMealLabelForDate(new Date()),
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

    syncDishReviews()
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
    loadOrder,
    submitOrder,
    updateStatus,
    advanceOrder,
    cancelOrder,
    applyDishReview
  }
})
