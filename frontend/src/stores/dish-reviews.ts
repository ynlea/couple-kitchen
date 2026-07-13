import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  listDishReviewsForDish,
  upsertDishReview
} from '../services/dish-reviews'
import { uploadDishReviewPhoto } from '../services/uploads'
import { useAuthStore } from './auth'
import type { DishReview, DishReviewInput } from '../types/dish-review'
import { hasDishReviewContent, isDishReview } from '../types/dish-review'
import type { RuntimeOrder } from '../types/order'
import { CACHE_STALE_TIME } from '../constants/cache'
import { createKeyedResourceCache } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'
import { useDishContentStore } from './dish-content'

function compareUpdatedDesc (left: DishReview, right: DishReview) {
  return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
}

export const useDishReviewStore = defineStore('dishReviews', () => {
  const dishReviewLists = createKeyedResourceCache<string, DishReview[]>({
    staleTimeMs: CACHE_STALE_TIME.detail,
    debugKey: 'dish-reviews'
  }, dishId => dishId)
  const reviews = ref<DishReview[]>([])
  const isLoading = ref(false)
  const isSaving = ref(false)
  const isUploading = ref(false)
  const lastError = ref<string | null>(null)

  const savedReviews = computed(() => reviews.value)

  function getReviewForOrderItem (orderId: string, orderItemId: string) {
    return reviews.value.find(review => review.orderId === orderId && review.orderItemId === orderItemId) ?? null
  }

  function getReviewsForOrder (orderId: string) {
    return reviews.value
      .filter(review => review.orderId === orderId)
      .slice()
      .sort(compareUpdatedDesc)
  }

  function getReviewsForDish (dishId: string) {
    return reviews.value
      .filter(review => review.dishId === dishId)
      .slice()
      .sort(compareUpdatedDesc)
  }

  function getReviewedCountForOrder (order: Pick<RuntimeOrder, 'id' | 'items'>) {
    return order.items.filter(item => item.review || getReviewForOrderItem(order.id, item.id)).length
  }

  function syncReviewsFromOrders (orders: Pick<RuntimeOrder, 'items'>[]) {
    const orderReviews = orders.flatMap(order => {
      return order.items
        .map(item => item.review)
        .filter(isDishReview)
    })

    mergeReviews(orderReviews)
  }

  async function loadReviewsForDish (dishId: string, options: EnsureResourceOptions = {}) {
    isLoading.value = true
    lastError.value = null
    try {
      const resource = dishReviewLists.get(dishId)
      await resource.ensure(async () => listDishReviewsForDish(await requireAccessToken(), dishId), options)
      const response = resource.data.value ?? []
      mergeReviews(response)
      return response
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isLoading.value = false
    }
  }

  async function uploadPhoto (filePath: string) {
    isUploading.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      return await uploadDishReviewPhoto(token, filePath)
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isUploading.value = false
    }
  }

  async function saveReview (input: DishReviewInput) {
    const note = input.note?.trim() || null
    const payload: DishReviewInput = {
      orderItemId: input.orderItemId,
      photoObjectKey: input.photoObjectKey ?? null,
      rating: input.rating ?? null,
      note
    }

    if (!hasDishReviewContent(payload)) {
      return null
    }

    isSaving.value = true
    lastError.value = null
    try {
      const token = await requireAccessToken()
      const review = await upsertDishReview(token, payload)
      mergeReview(review)
      dishReviewLists.invalidate(review.dishId)
      useDishContentStore().invalidateReviews(review.dishId)
      return review
    } catch (error) {
      lastError.value = getErrorMessage(error)
      throw error
    } finally {
      isSaving.value = false
    }
  }

  function mergeReviews (nextReviews: DishReview[]) {
    nextReviews.forEach(mergeReview)
  }

  function mergeReview (nextReview: DishReview) {
    const existingIndex = reviews.value.findIndex(review => review.id === nextReview.id)

    if (existingIndex >= 0) {
      reviews.value = reviews.value.map(review => review.id === nextReview.id ? nextReview : review)
    } else {
      reviews.value = [nextReview, ...reviews.value]
    }
  }

  registerSessionResource(() => {
    dishReviewLists.clear()
    reviews.value = []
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
    savedReviews,
    isLoading,
    isSaving,
    isUploading,
    lastError,
    saveReview,
    uploadPhoto,
    loadReviewsForDish,
    syncReviewsFromOrders,
    getReviewForOrderItem,
    getReviewsForOrder,
    getReviewsForDish,
    getReviewedCountForOrder
  }
})
