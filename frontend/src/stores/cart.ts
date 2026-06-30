import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Dish } from '../types/dish'

interface CartItem {
  id: string
  name: string
  imageUrl: string
  quantity: number
}

const ESTIMATED_DISH_PRICE = 28

export const useCartStore = defineStore('cart', () => {
  const itemsById = ref<Record<string, CartItem>>({})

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

  function addDish (dish: Dish) {
    const existing = itemsById.value[dish.id]
    if (existing) {
      existing.quantity += 1
      return
    }

    itemsById.value[dish.id] = {
      id: dish.id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      quantity: 1
    }
  }

  function changeQuantity (dishId: string, delta: number) {
    const existing = itemsById.value[dishId]
    if (!existing) return

    existing.quantity += delta
    if (existing.quantity <= 0) {
      delete itemsById.value[dishId]
    }
  }

  function removeDish (dishId: string) {
    delete itemsById.value[dishId]
  }

  function clearCart () {
    itemsById.value = {}
  }

  return {
    cartItems,
    totalCount,
    estimatedTotalPrice,
    countMap,
    addDish,
    changeQuantity,
    removeDish,
    clearCart
  }
})
