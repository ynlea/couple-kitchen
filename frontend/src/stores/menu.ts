import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { menuCategories as fallbackCategories, menuDate as fallbackDate } from '../mock/menu'
import { getMenuCategories } from '../services/menu'
import { useAuthStore } from './auth'
import type { DishCategory } from '../types/dish'

export const useMenuStore = defineStore('menu', () => {
  const categories = ref<DishCategory[]>(fallbackCategories)
  const date = ref(fallbackDate)
  const isLoading = ref(false)
  const lastError = ref<string | null>(null)

  const hasCategories = computed(() => categories.value.length > 0)

  async function loadMenu () {
    isLoading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const response = await getMenuCategories(token)
      categories.value = response.length > 0 ? response : fallbackCategories
      date.value = fallbackDate
      return categories.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      categories.value = fallbackCategories
      date.value = fallbackDate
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
