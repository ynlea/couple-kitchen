import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { RELEASE_ANNOUNCEMENT_READ_PREFIX } from '../constants/storage'
import {
  listPublishedAnnouncements,
  markAnnouncementRead,
  type ReleaseAnnouncement
} from '../services/announcements'
import { useAuthStore } from './auth'
import { registerSessionResource } from '../utils/session-resource-registry'

export const useAnnouncementsStore = defineStore('announcements', () => {
  const current = ref<ReleaseAnnouncement | null>(null)
  const history = ref<ReleaseAnnouncement[]>([])
  const isLoading = ref(false)
  const hasChecked = ref(false)
  let activeRequest: Promise<void> | null = null

  async function checkForCurrentAnnouncement() {
    if (hasChecked.value) return
    if (activeRequest) return activeRequest

    const authStore = useAuthStore()
    const token = authStore.accessToken
    if (!token || !authStore.hasHousehold) return

    activeRequest = (async () => {
      isLoading.value = true
      try {
        const response = await listPublishedAnnouncements(token, __APP_VERSION__)
        history.value = response.items
        const unread = response.items.find(item => {
          return !item.readAt && !hasLocalRead(authStore.user?.id ?? '', item.id)
        })
        if (!unread) return

        markLocalRead(authStore.user?.id ?? '', unread.id)
        current.value = unread
        void markAnnouncementRead(token, unread.id).catch(() => {
          // Local storage prevents repeat prompts if the network is unavailable.
        })
        await Taro.showModal({
          title: unread.title,
          content: `版本 v${unread.version}\n\n${unread.content}`,
          confirmText: '知道了',
          showCancel: false
        })
        current.value = null
      } catch {
        // Announcement failure must never block the main page.
      } finally {
        hasChecked.value = true
        isLoading.value = false
        activeRequest = null
      }
    })()

    return activeRequest
  }

  async function loadHistory() {
    const authStore = useAuthStore()
    const token = authStore.accessToken
    if (!token) return []
    isLoading.value = true
    try {
      const response = await listPublishedAnnouncements(token)
      history.value = response.items
      return response.items
    } finally {
      isLoading.value = false
    }
  }

  function clearCurrent() {
    current.value = null
  }

  registerSessionResource(() => {
    current.value = null
    history.value = []
    hasChecked.value = false
    activeRequest = null
  })

  function hasLocalRead(userId: string, announcementId: string) {
    try {
      return Taro.getStorageSync(`${RELEASE_ANNOUNCEMENT_READ_PREFIX}${userId}:${announcementId}`) === '1'
    } catch {
      return false
    }
  }

  function markLocalRead(userId: string, announcementId: string) {
    try {
      Taro.setStorageSync(`${RELEASE_ANNOUNCEMENT_READ_PREFIX}${userId}:${announcementId}`, '1')
    } catch {
      // Account-level read state still provides cross-device protection.
    }
  }

  return {
    current,
    history,
    isLoading,
    checkForCurrentAnnouncement,
    loadHistory,
    clearCurrent
  }
})
