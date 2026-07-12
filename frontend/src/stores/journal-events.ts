import { defineStore } from 'pinia'
import { ref } from 'vue'
import { deleteJournalSupplement, getJournalEvent, getJournalEventsOnThisDay, listJournalEvents, saveJournalSupplement, toggleJournalReaction } from '../services/journal-events'
import { uploadJournalSupplementPhoto } from '../services/uploads'
import type { JournalEvent, JournalEventFilter, JournalReactionType } from '../types/journal-event'
import { useAuthStore } from './auth'

export const useJournalEventsStore = defineStore('journalEvents', () => {
  const items = ref<JournalEvent[]>([])
  const activeFilter = ref<JournalEventFilter>(null)
  const nextCursor = ref<string | null>(null)
  const hasMore = ref(false)
  const isLoading = ref(false)
  const isLoadingMore = ref(false)
  const isSaving = ref(false)
  const error = ref('')
  let requestVersion = 0

  async function reload (filter: JournalEventFilter = activeFilter.value) {
    const version = ++requestVersion
    activeFilter.value = filter
    items.value = []
    nextCursor.value = null
    hasMore.value = false
    error.value = ''
    isLoading.value = true
    try {
      const token = await requireToken()
      const page = await listJournalEvents(token, { kind: filter, limit: 20 })
      if (version !== requestVersion) return
      items.value = unique(page.items)
      nextCursor.value = page.nextCursor
      hasMore.value = page.hasMore
    } catch (reason) {
      if (version === requestVersion) error.value = getMessage(reason)
    } finally {
      if (version === requestVersion) isLoading.value = false
    }
  }

  async function loadMore () {
    if (isLoading.value || isLoadingMore.value || !hasMore.value || !nextCursor.value) return
    const version = requestVersion
    isLoadingMore.value = true
    error.value = ''
    try {
      const token = await requireToken()
      const page = await listJournalEvents(token, {
        kind: activeFilter.value,
        cursor: nextCursor.value,
        limit: 20
      })
      if (version !== requestVersion) return
      items.value = unique([...items.value, ...page.items])
      nextCursor.value = page.nextCursor
      hasMore.value = page.hasMore
    } catch (reason) {
      if (version === requestVersion) error.value = getMessage(reason)
    } finally {
      if (version === requestVersion) isLoadingMore.value = false
    }
  }

  async function loadEvent (eventId: string) {
    const token = await requireToken()
    const event = await getJournalEvent(token, eventId)
    merge(event)
    return event
  }

  async function loadOnThisDay () {
    return getJournalEventsOnThisDay(await requireToken())
  }

  async function uploadPhoto (filePath: string) {
    return uploadJournalSupplementPhoto(await requireToken(), filePath)
  }

  async function saveSupplement (eventId: string, input: { note?: string | null; imageObjectKeys?: string[] }) {
    return saving(async token => {
      const event = await saveJournalSupplement(token, eventId, input)
      merge(event)
      return event
    })
  }

  async function removeSupplement (eventId: string) {
    return saving(async token => {
      await deleteJournalSupplement(token, eventId)
      return loadEvent(eventId)
    })
  }

  async function toggleReaction (eventId: string, type: JournalReactionType) {
    return saving(async token => {
      const event = await toggleJournalReaction(token, eventId, type)
      merge(event)
      return event
    })
  }

  async function saving<T> (action: (token: string) => Promise<T>) {
    isSaving.value = true
    error.value = ''
    try {
      return await action(await requireToken())
    } catch (reason) {
      error.value = getMessage(reason)
      throw reason
    } finally {
      isSaving.value = false
    }
  }

  function merge (event: JournalEvent) {
    const index = items.value.findIndex(item => item.id === event.id)
    if (index < 0) return
    items.value = items.value.map(item => item.id === event.id ? event : item)
  }

  async function requireToken () {
    const auth = useAuthStore()
    if (!auth.accessToken) await auth.bootstrap()
    if (!auth.accessToken) throw new Error('Authentication is required.')
    return auth.accessToken
  }

  function unique (events: JournalEvent[]) {
    return [...new Map(events.map(event => [event.id, event])).values()]
  }

  function getMessage (reason: unknown) {
    return reason instanceof Error ? reason.message : '加载失败，请重试'
  }

  return {
    items,
    activeFilter,
    hasMore,
    isLoading,
    isLoadingMore,
    isSaving,
    error,
    reload,
    loadMore,
    loadEvent,
    loadOnThisDay,
    uploadPhoto,
    saveSupplement,
    removeSupplement,
    toggleReaction
  }
})
