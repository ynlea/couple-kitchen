import { defineStore } from 'pinia'
import { CACHE_STALE_TIME } from '../constants/cache'
import { getDishReviewSummary, listDishReviewPage } from '../services/dish-reviews'
import type { ListDishReviewPageOptions } from '../services/dish-reviews'
import { getMenuDishDetail } from '../services/menu'
import type { DishDetail } from '../types/dish'
import type { DishReviewPage, DishReviewRating, DishReviewSummary } from '../types/dish-review'
import { createKeyedResourceCache } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'
import { useAuthStore } from './auth'

interface ReviewPageKey {
  dishId: string
  rating: DishReviewRating | null
}

export const useDishContentStore = defineStore('dishContent', () => {
  const details = createKeyedResourceCache<string, DishDetail>({
    staleTimeMs: CACHE_STALE_TIME.detail,
    debugKey: 'dish-detail'
  }, dishId => dishId)
  const summaries = createKeyedResourceCache<string, DishReviewSummary>({
    staleTimeMs: CACHE_STALE_TIME.detail,
    debugKey: 'dish-review-summary'
  }, key => key)
  const reviewPages = createKeyedResourceCache<ReviewPageKey, DishReviewPage>({
    staleTimeMs: CACHE_STALE_TIME.detail,
    debugKey: 'dish-review-page'
  }, serializeReviewPageKey)

  function getCachedDish (dishId: string) {
    return details.get(dishId).data.value ?? null
  }

  async function loadDish (dishId: string, options: EnsureResourceOptions = {}) {
    const resource = details.get(dishId)
    await resource.ensure(async () => getMenuDishDetail(await requireToken(), dishId), options)
    if (!resource.data.value) throw new Error('Dish is unavailable.')
    return resource.data.value
  }

  function getCachedSummary (dishId: string, recentLimit: number) {
    return summaries.get(getSummaryKey(dishId, recentLimit)).data.value ?? null
  }

  async function loadSummary (dishId: string, recentLimit: number, options: EnsureResourceOptions = {}) {
    const resource = summaries.get(getSummaryKey(dishId, recentLimit))
    await resource.ensure(async () => getDishReviewSummary(await requireToken(), dishId, recentLimit), options)
    if (!resource.data.value) throw new Error('Dish review summary is unavailable.')
    return resource.data.value
  }

  function getCachedReviewPage (dishId: string, rating: DishReviewRating | null) {
    return reviewPages.get({ dishId, rating }).data.value ?? null
  }

  async function loadReviewPage (
    dishId: string,
    rating: DishReviewRating | null,
    options: EnsureResourceOptions = {}
  ) {
    const key = { dishId, rating }
    const resource = reviewPages.get(key)
    await resource.ensure(async () => listDishReviewPage(await requireToken(), dishId, {
      limit: 20,
      rating
    }), options)
    if (!resource.data.value) throw new Error('Dish reviews are unavailable.')
    return resource.data.value
  }

  async function loadNextReviewPage (
    dishId: string,
    rating: DishReviewRating | null,
    cursor: string
  ) {
    const key = { dishId, rating }
    const resource = reviewPages.get(key)
    const page = await listDishReviewPage(await requireToken(), dishId, {
      limit: 20,
      rating,
      cursor
    } satisfies ListDishReviewPageOptions)
    const current = resource.data.value
    const nextPage = {
      items: uniqueReviews([...(current?.items ?? []), ...page.items]),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore
    }
    reviewPages.set(key, nextPage)
    return nextPage
  }

  function invalidateReviews (dishId: string) {
    summaries.entries().forEach(([key, resource]) => {
      if (key.startsWith(`${dishId}:`)) resource.invalidate()
    })
    reviewPages.entries().forEach(([key, resource]) => {
      if (key.dishId === dishId) resource.invalidate()
    })
  }

  registerSessionResource(() => {
    details.clear()
    summaries.clear()
    reviewPages.clear()
  })

  async function requireToken () {
    const authStore = useAuthStore()
    if (!authStore.accessToken) await authStore.bootstrap()
    if (!authStore.accessToken) throw new Error('Authentication is required.')
    return authStore.accessToken
  }

  return {
    getCachedDish,
    loadDish,
    getCachedSummary,
    loadSummary,
    getCachedReviewPage,
    loadReviewPage,
    loadNextReviewPage,
    invalidateReviews
  }
})

function getSummaryKey (dishId: string, recentLimit: number) {
  return `${dishId}:${recentLimit}`
}

function serializeReviewPageKey (key: ReviewPageKey) {
  return `${key.dishId}:${key.rating ?? 'all'}`
}

function uniqueReviews (items: DishReviewPage['items']) {
  return [...new Map(items.map(review => [review.id, review])).values()]
}
