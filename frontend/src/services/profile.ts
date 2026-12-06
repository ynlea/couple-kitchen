import type { HouseholdRole, HouseholdSummary } from '../types/auth'
import type { DishReviewRating } from '../types/dish-review'
import type { RuntimeOrderStatus } from '../types/order'
import type { HouseholdStorageSummary } from '../utils/storage-quota'
import { apiRequest } from './http'

export type { HouseholdStorageSummary } from '../utils/storage-quota'

export interface HouseholdSpaceUser {
  id: string
  nickname: string | null
  avatarUrl: string | null
}

export interface HouseholdSpaceHousehold {
  id: string
  name: string | null
  role: HouseholdRole
  inviteCode: string
}

export interface HouseholdSpaceMember {
  id: string
  userId: string
  nickname: string | null
  avatarUrl: string | null
  role: HouseholdRole
  joinedAt: string
}

export interface HouseholdSpaceStats {
  totalOrders: number
  completedOrders: number
  totalReviews: number
  photoReviews: number
}

export interface HouseholdSpaceSummary {
  user: HouseholdSpaceUser
  household: HouseholdSpaceHousehold
  members: HouseholdSpaceMember[]
  stats: HouseholdSpaceStats
  storage?: HouseholdStorageSummary
}

export interface HouseholdActivityOrder {
  id: string
  mealLabel: string
  status: RuntimeOrderStatus
  createdAt: string
  submittedAt: string
  totalPrice: number
  itemCount: number
  previewImageUrl: string | null
  previewDishName: string | null
}

export interface HouseholdActivityReview {
  id: string
  dishId: string
  dishName: string
  dishImageUrl: string | null
  photoUrl: string | null
  rating: DishReviewRating | null
  note: string | null
  updatedAt: string
}

export interface HouseholdActivity {
  recentOrders: HouseholdActivityOrder[]
  recentReviews: HouseholdActivityReview[]
  stats: HouseholdSpaceStats
}

export function getHouseholdSpace (token: string) {
  return apiRequest<HouseholdSpaceSummary>({
    path: '/households/current/space',
    token
  })
}

export function getHouseholdStorage (token: string) {
  return apiRequest<HouseholdStorageSummary>({
    path: '/households/current/storage',
    token
  })
}

export function getHouseholdActivity (token: string) {
  return apiRequest<HouseholdActivity>({
    path: '/households/current/activity',
    token
  })
}

export function refreshHouseholdInviteCode (token: string) {
  return apiRequest<HouseholdSummary>({
    path: '/households/invite-code/refresh',
    method: 'POST',
    token
  })
}

export function leaveCurrentHousehold (token: string) {
  return apiRequest<{ left: true }>({
    path: '/households/current/membership',
    method: 'DELETE',
    token
  })
}

export function dissolveCurrentHousehold (token: string) {
  return apiRequest<{ dissolved: true }>({
    path: '/households/current',
    method: 'DELETE',
    token
  })
}

export function transferHouseholdOwnership (token: string, targetUserId: string) {
  return apiRequest<HouseholdSummary>({
    path: '/households/current/ownership/transfer',
    method: 'POST',
    token,
    data: { targetUserId }
  })
}
