import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  getHouseholdActivity,
  getHouseholdSpace,
  leaveCurrentHousehold,
  refreshHouseholdInviteCode,
  setAdminCredential
} from '../services/profile'
import type {
  HouseholdActivity,
  HouseholdSpaceSummary
} from '../services/profile'
import { useAuthStore } from './auth'

export const useHouseholdSpaceStore = defineStore('householdSpace', () => {
  const space = ref<HouseholdSpaceSummary | null>(null)
  const activity = ref<HouseholdActivity | null>(null)
  const isSpaceLoading = ref(false)
  const isActivityLoading = ref(false)
  const isRefreshingInviteCode = ref(false)
  const isSettingAdminCredential = ref(false)
  const isLeavingHousehold = ref(false)
  const spaceError = ref<string | null>(null)
  const activityError = ref<string | null>(null)

  const hasRecentActivity = computed(() => {
    return Boolean(
      activity.value?.recentOrders.length ||
      activity.value?.recentReviews.length
    )
  })

  async function loadSpace () {
    isSpaceLoading.value = true
    spaceError.value = null
    try {
      const token = await requireAccessToken()
      space.value = await getHouseholdSpace(token)
      return space.value
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isSpaceLoading.value = false
    }
  }

  async function loadActivity () {
    isActivityLoading.value = true
    activityError.value = null
    try {
      const token = await requireAccessToken()
      activity.value = await getHouseholdActivity(token)
      return activity.value
    } catch (error) {
      activityError.value = getErrorMessage(error)
      throw error
    } finally {
      isActivityLoading.value = false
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
      }

      return household
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isRefreshingInviteCode.value = false
    }
  }

  async function saveAdminCredential (credential: string) {
    isSettingAdminCredential.value = true
    spaceError.value = null

    try {
      const token = await requireAccessToken()
      const response = await setAdminCredential(token, credential)

      if (space.value) {
        space.value = {
          ...space.value,
          household: {
            ...space.value.household,
            hasAdminCredential: true
          }
        }
      }

      return response
    } catch (error) {
      spaceError.value = getErrorMessage(error)
      throw error
    } finally {
      isSettingAdminCredential.value = false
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
    isSettingAdminCredential,
    isLeavingHousehold,
    spaceError,
    activityError,
    hasRecentActivity,
    loadSpace,
    loadActivity,
    refreshInviteCode,
    saveAdminCredential,
    leaveHousehold
  }
})
