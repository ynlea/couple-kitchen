import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { CART_STORAGE_KEY } from '../constants/storage'
import type { Dish } from '../types/dish'

export interface CartItem {
  id: string
  name: string
  imageUrl: string
  quantity: number
}

const ESTIMATED_DISH_PRICE = 28

function isCartItem (value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false

  const item = value as Partial<CartItem>
  return typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.imageUrl === 'string' &&
    typeof item.quantity === 'number' &&
    item.quantity > 0
}

function getInitialCart (): Record<string, CartItem> {
  try {
    const stored = Taro.getStorageSync(CART_STORAGE_KEY) as unknown
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      return {}
    }

    return Object.values(stored as Record<string, unknown>).reduce<Record<string, CartItem>>((items, value) => {
      if (isCartItem(value)) {
        items[value.id] = value
      }
      return items
    }, {})
  } catch (error) {
    console.warn('Failed to read cart.', error)
    return {}
  }
}

export const useCartStore = defineStore('cart', () => {
  const itemsById = ref<Record<string, CartItem>>(getInitialCart())

  const cartItems = computed(() => Object.values(itemsById.value))
  const totalCount = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + item.quantity, 0)
  })
  const estimatedTotalPrice = computed(() => totalCount.value * ESTIMATED_DISH_PRICE)
  const countMap = computed<Record<string, number>>(() => {
    return cartItems.value.reduce<Record<string, number>>((map, item) => {
      map[item.id] = item.quantity
      return map
    }, {})
  })

  function persistCart () {
    Taro.setStorageSync(CART_STORAGE_KEY, itemsById.value)
  }

  function addDish (dish: Dish) {
    const existing = itemsById.value[dish.id]
    if (existing) {
      existing.quantity += 1
      persistCart()
      return
    }

    itemsById.value[dish.id] = {
      id: dish.id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      quantity: 1
    }
    persistCart()
  }

  function addOrderItems (items: Array<{ dishId: string; name: string; imageUrl?: string; quantity: number }>) {
    let addedCount = 0
    for (const item of items) {
      const qty = Math.max(0, Math.round(item.quantity))
      if (!item.dishId || qty <= 0) continue
      const existing = itemsById.value[item.dishId]
      if (existing) {
        existing.quantity += qty
      } else {
        itemsById.value[item.dishId] = {
          id: item.dishId,
          name: item.name,
          imageUrl: item.imageUrl ?? '',
          quantity: qty
        }
      }
      addedCount += qty
    }
    if (addedCount > 0) {
      persistCart()
    }
    return addedCount
  }

  function changeQuantity (dishId: string, delta: number) {
    const existing = itemsById.value[dishId]
    if (!existing) return

    existing.quantity += delta
    if (existing.quantity <= 0) {
      delete itemsById.value[dishId]
    }
    persistCart()
  }

  function removeDish (dishId: string) {
    delete itemsById.value[dishId]
    persistCart()
  }

  function clearCart () {
    itemsById.value = {}
    persistCart()
  }

  function removeUnavailableDishes (availableDishIds: string[]) {
    const availableDishIdSet = new Set(availableDishIds)
    const nextItems = Object.values(itemsById.value).reduce<Record<string, CartItem>>((items, item) => {
      if (availableDishIdSet.has(item.id)) {
        items[item.id] = item
      }
      return items
    }, {})

    if (Object.keys(nextItems).length === Object.keys(itemsById.value).length) {
      return
    }

    itemsById.value = nextItems
    persistCart()
  }

  return {
    cartItems,
    totalCount,
    estimatedTotalPrice,
    countMap,
    addDish,
    addOrderItems,
    changeQuantity,
    removeDish,
    clearCart,
    removeUnavailableDishes
  }
})
