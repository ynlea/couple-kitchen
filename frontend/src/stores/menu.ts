import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getMenuCategories } from '../services/menu'
import { useAuthStore } from './auth'
import type { DishCategory } from '../types/dish'
import { CACHE_STALE_TIME } from '../constants/cache'
import { createCachedResource } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'

function getTodayMenuDate () {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const useMenuStore = defineStore('menu', () => {
  const menuResource = createCachedResource<DishCategory[]>({
    staleTimeMs: CACHE_STALE_TIME.menu,
    debugKey: 'menu'
  })
  const categories = ref<DishCategory[]>([])
  const date = ref(getTodayMenuDate())
  const lastError = ref<string | null>(null)

  const hasCategories = computed(() => categories.value.length > 0)
  const isLoading = computed(() => menuResource.isLoading.value || menuResource.isRefreshing.value)

  async function loadMenu (options: EnsureResourceOptions = {}) {
    lastError.value = null
    try {
      await menuResource.ensure(async () => {
        const token = await requireAccessToken()
        return getMenuCategories(token)
      }, options)
      categories.value = menuResource.data.value ?? categories.value
      date.value = getTodayMenuDate()
      return categories.value
    } catch (error) {
      lastError.value = getErrorMessage(error)
      date.value = getTodayMenuDate()
      throw error
    }
  }

  function invalidateMenu () {
    menuResource.invalidate()
  }

  registerSessionResource(() => {
    menuResource.clear()
    categories.value = []
    lastError.value = null
  })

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
    loadMenu,
    invalidateMenu
  }
})
