import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  clearCheckedShoppingList,
  createManualShoppingListItem,
  deleteShoppingListItem,
  getShoppingList,
  importShoppingListItems,
  updateShoppingListItem
} from '../services/shopping-list'
import type {
  ImportShoppingListItemInput,
  IngredientCategory,
  ShoppingListItem,
  ShoppingListResponse
} from '../types/recipe'
import { useAuthStore } from './auth'

export const useShoppingListStore = defineStore('shopping-list', () => {
  const authStore = useAuthStore()
  const items = ref<ShoppingListItem[]>([])
  const isLoading = ref(false)
  const hasLoaded = ref(false)
  const errorMessage = ref('')

  const uncheckedCount = computed(() => items.value.filter(item => !item.isChecked).length)
  const checkedCount = computed(() => items.value.filter(item => item.isChecked).length)

  function applyResponse (res: ShoppingListResponse) {
    items.value = res.items
    hasLoaded.value = true
    errorMessage.value = ''
  }

  function reset () {
    items.value = []
    hasLoaded.value = false
    errorMessage.value = ''
  }

  async function load (options: { force?: boolean; silent?: boolean } = {}) {
    const token = authStore.accessToken
    if (!token) {
      reset()
      return
    }
    if (!options.force && hasLoaded.value) return
    if (!options.silent) isLoading.value = true
    errorMessage.value = ''
    try {
      const res = await getShoppingList(token)
      applyResponse(res)
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '买菜清单加载失败'
      throw error
    } finally {
      if (!options.silent) isLoading.value = false
    }
  }

  async function importSelected (selectedItems: ImportShoppingListItemInput[]) {
    const token = authStore.accessToken
    if (!token) throw new Error('请先登录')
    const res = await importShoppingListItems(token, selectedItems)
    applyResponse(res)
    return res
  }

  async function addManualItem (payload: {
    name: string
    category?: IngredientCategory
    quantity?: number | null
    unit?: string | null
    quantityText?: string | null
    note?: string | null
  }) {
    const token = authStore.accessToken
    if (!token) throw new Error('请先登录')
    const created = await createManualShoppingListItem(token, payload)
    items.value = [created, ...items.value]
    return created
  }

  async function toggleChecked (itemId: string) {
    const token = authStore.accessToken
    if (!token) throw new Error('请先登录')
    const target = items.value.find(item => item.id === itemId)
    if (!target) return
    const nextChecked = !target.isChecked
    // 乐观更新，失败时回滚
    target.isChecked = nextChecked
    try {
      const updated = await updateShoppingListItem(token, itemId, { isChecked: nextChecked })
      items.value = items.value.map(item => item.id === itemId ? updated : item)
    } catch (error) {
      target.isChecked = !nextChecked
      throw error
    }
  }

  async function removeItem (itemId: string) {
    const token = authStore.accessToken
    if (!token) throw new Error('请先登录')
    const backup = items.value
    items.value = items.value.filter(item => item.id !== itemId)
    try {
      await deleteShoppingListItem(token, itemId)
    } catch (error) {
      items.value = backup
      throw error
    }
  }

  async function clearChecked () {
    const token = authStore.accessToken
    if (!token) throw new Error('请先登录')
    const res = await clearCheckedShoppingList(token)
    applyResponse(res)
    return res
  }

  return {
    items,
    isLoading,
    hasLoaded,
    errorMessage,
    uncheckedCount,
    checkedCount,
    load,
    reset,
    importSelected,
    addManualItem,
    toggleChecked,
    removeItem,
    clearChecked
  }
})
