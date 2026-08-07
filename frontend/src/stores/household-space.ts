import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  getHouseholdActivity,
  getHouseholdSpace,
  dissolveCurrentHousehold,
  leaveCurrentHousehold,
  refreshHouseholdInviteCode,
  transferHouseholdOwnership
} from '../services/profile'
import type {
  HouseholdActivity,
  HouseholdSpaceSummary
} from '../services/profile'
import { useAuthStore } from './auth'
import { CACHE_STALE_TIME } from '../constants/cache'
import { createCachedResource } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'

export const useHouseholdSpaceStore = defineStore('householdSpace', () => {
  const spaceResource = createCachedResource<HouseholdSpaceSummary>({
    staleTimeMs: CACHE_STALE_TIME.household,
    debugKey: 'household-space'
  })
  const activityResource = createCachedResource<HouseholdActivity>({
    staleTimeMs: CACHE_STALE_TIME.household,
    debugKey: 'household-activity'
  })
  const space = ref<HouseholdSpaceSummary | null>(null)
  const activity = ref<HouseholdActivity | null>(null)
  const isSpaceLoading = computed(() => spaceResource.isLoading.value || spaceResource.isRefreshing.value)
  const isActivityLoading = computed(() => activityResource.isLoading.value || activityResource.isRefreshing.value)
  const isRefreshingInviteCode = ref(false)
  const isLeavingHousehold = ref(false)
  const isDissolvingHousehold = ref(false)
  const isTransferringOwnership = ref(false)
  const spaceError = ref<string | null>(null)
  const activityError = ref<string | null>(null)

  const hasRecentActivity = computed(() => {
    return Boolean(
      activity.value?.recentOrders.length ||
      activity.value?.recentReviews.length
    )
  })

  async function loadSpace (options: EnsureResourceOptions = {}) {
    spaceError.value = null
    try {
      await spaceResource.ensure(async () => getHouseholdSpace(await requireAccessToken()), options)
      space.value = spaceResource.data.value ?? space.value
      return space.value
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    }
  }

  async function loadActivity (options: EnsureResourceOptions = {}) {
    activityError.value = null
    try {
      await activityResource.ensure(async () => getHouseholdActivity(await requireAccessToken()), options)
      activity.value = activityResource.data.value ?? activity.value
      return activity.value
    } catch (error) {
      activityError.value = getErrorMessage(error)
      throw error
    }
  }

  async function refreshInviteCode () {
    isRefreshingInviteCode.value = true
    spaceError.value = null
    try {
      const token = await requireAccessToken()
      const household = await refreshHouseholdInviteCode(token)
      const authStore = useAuthStore()
      authStore.setCurrentHousehold(household)

      if (space.value) {
        space.value = {
          ...space.value,
          household: {
            ...space.value.household,
            inviteCode: household.inviteCode,
            name: household.name,
            role: household.role
          }
        }
        spaceResource.set(space.value)
      }

      return household
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isRefreshingInviteCode.value = false
    }
  }

  async function leaveHousehold () {
    isLeavingHousehold.value = true
    spaceError.value = null
    try {
      const token = await requireAccessToken()
      const response = await leaveCurrentHousehold(token)
      const authStore = useAuthStore()
      authStore.setCurrentHousehold(null)
      space.value = null
      activity.value = null
      return response
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isLeavingHousehold.value = false
    }
  }

  async function dissolveHousehold () {
    isDissolvingHousehold.value = true
    spaceError.value = null
    try {
      const token = await requireAccessToken()
      const response = await dissolveCurrentHousehold(token)
      const authStore = useAuthStore()
      authStore.setCurrentHousehold(null)
      space.value = null
      activity.value = null
      return response
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isDissolvingHousehold.value = false
    }
  }

  async function transferOwnership (targetUserId: string) {
    isTransferringOwnership.value = true
    spaceError.value = null
    try {
      const token = await requireAccessToken()
      const household = await transferHouseholdOwnership(token, targetUserId)
      const authStore = useAuthStore()
      authStore.setCurrentHousehold(household)
      if (space.value) {
        space.value = {
          ...space.value,
          household: {
            ...space.value.household,
            role: household.role,
            name: household.name,
            inviteCode: household.inviteCode
          },
          members: space.value.members.map(member => {
            if (member.userId === authStore.user?.id) {
              return { ...member, role: 'member' as const }
            }
            if (member.userId === targetUserId) {
              return { ...member, role: 'owner' as const }
            }
            return member
          })
        }
        spaceResource.set(space.value)
      }
      return household
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isTransferringOwnership.value = false
    }
  }

  registerSessionResource(() => {
    spaceResource.clear()
    activityResource.clear()
    space.value = null
    activity.value = null
    spaceError.value = null
    activityError.value = null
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
    space,
    activity,
    isSpaceLoading,
    isActivityLoading,
    isRefreshingInviteCode,
    isLeavingHousehold,
    isDissolvingHousehold,
    isTransferringOwnership,
    spaceError,
    activityError,
    hasRecentActivity,
    loadSpace,
    loadActivity,
    refreshInviteCode,
    leaveHousehold,
    dissolveHousehold,
    transferOwnership
  }
})
