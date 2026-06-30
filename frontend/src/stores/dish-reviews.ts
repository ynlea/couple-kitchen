import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { DISH_REVIEWS_STORAGE_KEY } from '../constants/storage'
import type { DishReview, DishReviewInput, DishReviewRating } from '../types/dish-review'
import type { RuntimeOrder } from '../types/order'

function isDishReviewRating (value: unknown): value is DishReviewRating {
  return value === 'like' || value === 'normal' || value === 'adjust'
}

function hasReviewContent (value: Pick<DishReviewInput, 'photoPath' | 'rating' | 'note'>) {
  return Boolean(value.photoPath || value.rating || value.note?.trim())
}

function isDishReview (value: unknown): value is DishReview {
  if (!value || typeof value !== 'object') return false

  const review = value as Partial<DishReview>
  return typeof review.id === 'string' &&
    typeof review.orderId === 'string' &&
    typeof review.orderItemId === 'string' &&
    typeof review.dishId === 'string' &&
    typeof review.dishName === 'string' &&
    (typeof review.dishImageUrl === 'undefined' || typeof review.dishImageUrl === 'string') &&
    typeof review.quantity === 'number' &&
    review.quantity > 0 &&
    (typeof review.photoPath === 'undefined' || typeof review.photoPath === 'string') &&
    (typeof review.rating === 'undefined' || isDishReviewRating(review.rating)) &&
    (typeof review.note === 'undefined' || typeof review.note === 'string') &&
    typeof review.createdAt === 'string' &&
    typeof review.updatedAt === 'string' &&
    hasReviewContent(review)
}

function getInitialReviews (): DishReview[] {
  try {
    const stored = Taro.getStorageSync(DISH_REVIEWS_STORAGE_KEY) as unknown
    if (!Array.isArray(stored)) return []
    return stored.filter(isDishReview)
  } catch (error) {
    console.warn('Failed to read dish reviews.', error)
    return []
  }
}

function createReviewId (orderId: string, orderItemId: string) {
  return `${orderId}:${orderItemId}`
}

function compareUpdatedDesc (left: DishReview, right: DishReview) {
  return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
}

export const useDishReviewStore = defineStore('dishReviews', () => {
  const reviews = ref<DishReview[]>(getInitialReviews())

  const savedReviews = computed(() => reviews.value)

  function persistReviews () {
    Taro.setStorageSync(DISH_REVIEWS_STORAGE_KEY, reviews.value)
  }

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
    return order.items.filter(item => getReviewForOrderItem(order.id, item.id)).length
  }

  function saveReview (input: DishReviewInput) {
    const note = input.note?.trim()
    if (!hasReviewContent({ photoPath: input.photoPath, rating: input.rating, note })) {
      return null
    }

    const now = new Date().toISOString()
    const existing = getReviewForOrderItem(input.orderId, input.orderItemId)
    const review: DishReview = {
      id: existing?.id ?? createReviewId(input.orderId, input.orderItemId),
      orderId: input.orderId,
      orderItemId: input.orderItemId,
      dishId: input.dishId,
      dishName: input.dishName,
      dishImageUrl: input.dishImageUrl,
      quantity: input.quantity,
      photoPath: input.photoPath,
      rating: input.rating,
      note: note || undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    }

    if (existing) {
      reviews.value = reviews.value.map(item => item.id === existing.id ? review : item)
    } else {
      reviews.value = [review, ...reviews.value]
    }
    persistReviews()
    return review
  }

  return {
    savedReviews,
    saveReview,
    getReviewForOrderItem,
    getReviewsForOrder,
    getReviewsForDish,
    getReviewedCountForOrder
  }
})
