import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getMenuCategories } from '../services/menu'
import { useAuthStore } from './auth'
import type { DishCategory } from '../types/dish'

function getTodayMenuDate () {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const useMenuStore = defineStore('menu', () => {
  const categories = ref<DishCategory[]>([])
  const date = ref(getTodayMenuDate())
  const isLoading = ref(false)
  const lastError = ref<string | null>(null)

  const hasCategories = computed(() => categories.value.length > 0)

  async function loadMenu () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const response = await getMenuCategories(token)
      categories.value = response
      date.value = getTodayMenuDate()
      return categories.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      categories.value = []
      date.value = getTodayMenuDate()
      throw error
    } finally {
      isLoading.value = false
    }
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
    categories,
    date,
    isLoading,
    lastError,
    hasCategories,
    loadMenu
  }
})
