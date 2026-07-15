import { apiRequest } from './http'
import type {
  WeeklyJournal,
  WeeklyJournalEventsResponse,
  WeeklyJournalPage,
  WeeklySnapshot
} from '../types/weekly-journal'

export function getCurrentWeeklyPreview (token: string) {
  return apiRequest<WeeklySnapshot>({ path: '/journal/weekly/current-preview', token })
}

export function listWeeklyJournals (token: string, cursor?: string | null) {
  return apiRequest<WeeklyJournalPage>({
    path: '/journal/weekly',
    token,
    data: { limit: 12, ...(cursor ? { cursor } : {}) }
  })
}

export function getWeeklyJournal (token: string, id: string) {
  return apiRequest<WeeklyJournal>({ path: `/journal/weekly/${id}`, token })
}

export function getCurrentWeeklyEvents (token: string, cursor?: string | null) {
  return apiRequest<WeeklyJournalEventsResponse>({
    path: '/journal/weekly/current-events',
    token,
    data: { limit: 30, ...(cursor ? { cursor } : {}) }
  })
}

export function getWeeklyJournalEvents (token: string, id: string, cursor?: string | null) {
  return apiRequest<WeeklyJournalEventsResponse>({
    path: `/journal/weekly/${id}/events`,
    token,
    data: { limit: 30, ...(cursor ? { cursor } : {}) }
  })
}

export function saveWeeklyReflection (
  token: string,
  id: string,
  input: { mood: string | null; note: string | null }
) {
  return apiRequest({
    path: `/journal/weekly/${id}/reflection`,
    method: 'PUT',
    token,
    data: input
  })
}
