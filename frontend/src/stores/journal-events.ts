import { defineStore } from 'pinia'
import { ref } from 'vue'
import { deleteJournalSupplement, getJournalEvent, getJournalEventsOnThisDay, listJournalEvents, saveJournalSupplement, toggleJournalReaction } from '../services/journal-events'
import { uploadJournalSupplementPhoto } from '../services/uploads'
import type { JournalEvent, JournalEventFilter, JournalEventPage, JournalReactionType } from '../types/journal-event'
import { useAuthStore } from './auth'
import { CACHE_STALE_TIME } from '../constants/cache'
import { createCachedResource, createKeyedResourceCache } from '../utils/resource-cache'
import type { EnsureResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'

export const useJournalEventsStore = defineStore('journalEvents', () => {
  const pageCache = createKeyedResourceCache<string, JournalEventPage>({
    staleTimeMs: CACHE_STALE_TIME.journal,
    debugKey: 'journal-page'
  }, key => key)
  const detailCache = createKeyedResourceCache<string, JournalEvent>({
    staleTimeMs: CACHE_STALE_TIME.detail,
    debugKey: 'journal-detail'
  }, eventId => eventId)
  const onThisDayResource = createCachedResource<JournalEvent[]>({
    staleTimeMs: CACHE_STALE_TIME.journal,
    debugKey: 'journal-on-this-day'
  })
  const items = ref<JournalEvent[]>([])
  const activeFilter = ref<JournalEventFilter>(null)
  const nextCursor = ref<string | null>(null)
  const hasMore = ref(false)
  const isLoading = ref(false)
  const isLoadingMore = ref(false)
  const isSaving = ref(false)
  const error = ref('')
  let requestVersion = 0

  async function reload (filter: JournalEventFilter = activeFilter.value, options: EnsureResourceOptions = {}) {
    const version = ++requestVersion
    const key = getFilterKey(filter)
    const resource = pageCache.get(key)
    activeFilter.value = filter
    if (resource.hasData.value) {
      applyPage(resource.data.value as JournalEventPage)
    } else {
      items.value = []
      nextCursor.value = null
      hasMore.value = false
    }
    error.value = ''
    isLoading.value = !resource.hasData.value
    try {
      await resource.ensure(async () => listJournalEvents(await requireToken(), { kind: filter, limit: 20 }), options)
      if (version !== requestVersion) return
      if (resource.data.value) applyPage(resource.data.value)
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
      const nextPage = {
        items: unique([...items.value, ...page.items]),
        nextCursor: page.nextCursor,
        hasMore: page.hasMore
      }
      pageCache.set(getFilterKey(activeFilter.value), nextPage)
      applyPage(nextPage)
    } catch (reason) {
      if (version === requestVersion) error.value = getMessage(reason)
    } finally {
      if (version === requestVersion) isLoadingMore.value = false
    }
  }

  async function loadEvent (eventId: string, options: EnsureResourceOptions = {}) {
    const resource = detailCache.get(eventId)
    await resource.ensure(async () => getJournalEvent(await requireToken(), eventId), options)
    const event = resource.data.value
    if (!event) throw new Error('Journal event is unavailable.')
    merge(event)
    return event
  }

  async function loadOnThisDay (options: EnsureResourceOptions = {}) {
    await onThisDayResource.ensure(async () => getJournalEventsOnThisDay(await requireToken()), options)
    return onThisDayResource.data.value ?? []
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
    detailCache.set(event.id, event)
    pageCache.entries().forEach(([key, resource]) => {
      if (!resource.hasData.value || !resource.data.value) return
      const page = resource.data.value
      if (!page.items.some(item => item.id === event.id)) return
      pageCache.set(key, {
        ...page,
        items: page.items.map(item => item.id === event.id ? event : item)
      })
    })
    items.value = items.value.map(item => item.id === event.id ? event : item)
  }

  function applyPage (page: JournalEventPage) {
    items.value = unique(page.items)
    nextCursor.value = page.nextCursor
    hasMore.value = page.hasMore
  }

  function getFilterKey (filter: JournalEventFilter) {
    return filter ?? 'all'
  }

  registerSessionResource(() => {
    requestVersion += 1
    pageCache.clear()
    detailCache.clear()
    onThisDayResource.clear()
    items.value = []
    activeFilter.value = null
    nextCursor.value = null
    hasMore.value = false
    error.value = ''
  })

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
