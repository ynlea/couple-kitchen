import { apiRequest } from './http'
import type { JournalEvent, JournalEventFilter, JournalEventPage, JournalReactionType } from '../types/journal-event'

export function listJournalEvents (
  token: string,
  options: { kind?: JournalEventFilter; cursor?: string | null; limit?: number } = {}
) {
  const query = [`limit=${options.limit ?? 20}`]
  if (options.kind) query.push(`kind=${encodeURIComponent(options.kind)}`)
  if (options.cursor) query.push(`cursor=${encodeURIComponent(options.cursor)}`)
  return apiRequest<JournalEventPage>({
    path: `/journal/events?${query.join('&')}`,
    token
  })
}

export function getJournalEvent (token: string, eventId: string) {
  return apiRequest<JournalEvent>({
    path: `/journal/events/${encodeURIComponent(eventId)}`,
    token
  })
}

export function getJournalEventsOnThisDay (token: string) {
  return apiRequest<JournalEvent[]>({ path: '/journal/events/on-this-day', token })
}

export function saveJournalSupplement (
  token: string,
  eventId: string,
  input: { note?: string | null; imageObjectKeys?: string[] }
) {
  return apiRequest<JournalEvent>({
    path: `/journal/events/${encodeURIComponent(eventId)}/supplement`,
    method: 'PUT',
    token,
    data: input
  })
}

export function deleteJournalSupplement (token: string, eventId: string) {
  return apiRequest<{ deleted: boolean }>({
    path: `/journal/events/${encodeURIComponent(eventId)}/supplement`,
    method: 'DELETE',
    token
  })
}

export function toggleJournalReaction (
  token: string,
  eventId: string,
  type: JournalReactionType
) {
  return apiRequest<JournalEvent>({
    path: `/journal/events/${encodeURIComponent(eventId)}/reaction`,
    method: 'PUT',
    token,
    data: { type }
  })
}
