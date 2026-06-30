import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ORDERS_STORAGE_KEY } from '../constants/storage'
import type { CartItem } from './cart'
import type { KitchenStatus, RuntimeOrder, RuntimeOrderItem, RuntimeOrderStatus } from '../types/order'

const ESTIMATED_DISH_PRICE = 28
const STATUS_FLOW: RuntimeOrderStatus[] = ['pending', 'cooking', 'done', 'cancelled']
const TERMINAL_STATUSES: RuntimeOrderStatus[] = ['done', 'cancelled']

function isRuntimeOrderItem (value: unknown): value is RuntimeOrderItem {
  if (!value || typeof value !== 'object') return false

  const item = value as Partial<RuntimeOrderItem>
  return typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    (typeof item.imageUrl === 'undefined' || typeof item.imageUrl === 'string') &&
    typeof item.quantity === 'number' &&
    item.quantity > 0
}

function isRuntimeOrderStatus (status: unknown): status is RuntimeOrderStatus {
  return STATUS_FLOW.includes(status as RuntimeOrderStatus)
}

function isRuntimeOrder (value: unknown): value is RuntimeOrder {
  if (!value || typeof value !== 'object') return false

  const order = value as Partial<RuntimeOrder>
  return typeof order.id === 'string' &&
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

function formatTime (date: Date) {
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${hour}:${minute}`
}

function createOrderId (date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  const millisecond = String(date.getMilliseconds()).padStart(3, '0')
  return `#${year}${month}${day}${hour}${minute}${second}${millisecond}`
}

function toOrderItems (cartItems: CartItem[]): RuntimeOrderItem[] {
  return cartItems.map(item => ({
    id: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    quantity: item.quantity
  }))
}

export const useOrderStore = defineStore('orders', () => {
  const orders = ref<RuntimeOrder[]>(getInitialOrders())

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

  function persistOrders () {
    Taro.setStorageSync(ORDERS_STORAGE_KEY, orders.value)
  }

  function submitOrder (cartItems: CartItem[]) {
    const now = new Date()
    const items = toOrderItems(cartItems)
    const totalCount = items.reduce((sum, item) => sum + item.quantity, 0)
    if (totalCount <= 0) return null

    const order: RuntimeOrder = {
      id: createOrderId(now),
      submittedAt: formatTime(now),
      mealLabel: '今日点餐',
      status: 'pending',
      items,
      totalPrice: totalCount * ESTIMATED_DISH_PRICE
    }

    orders.value = [order, ...orders.value]
    persistOrders()
    return order
  }

  function updateStatus (orderId: string, status: RuntimeOrderStatus) {
    const order = orders.value.find(order => order.id === orderId)
    if (!order) return
    order.status = status
    persistOrders()
  }

  function advanceOrder (orderId: string) {
    const order = orders.value.find(order => order.id === orderId)
    if (!order) return

    if (order.status === 'pending') {
      order.status = 'cooking'
    } else if (order.status === 'cooking') {
      order.status = 'done'
    }

    persistOrders()
  }

  function cancelOrder (orderId: string) {
    const order = orders.value.find(order => order.id === orderId)
    if (!order || TERMINAL_STATUSES.includes(order.status)) return
    order.status = 'cancelled'
    persistOrders()
  }

  return {
    runtimeOrders,
    activeOrders,
    completedOrders,
    latestOrder,
    kitchenOrders,
    kitchenCounts,
    submitOrder,
    updateStatus,
    advanceOrder,
    cancelOrder
  }
})
