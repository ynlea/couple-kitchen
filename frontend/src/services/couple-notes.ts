import { apiRequest } from './http'
import type { CoupleNote, CoupleNoteCategory, CoupleNoteInput } from '../types/couple-note'

export function listCoupleNotes (token: string, options: { category?: CoupleNoteCategory | null; search?: string } = {}) {
  const query: string[] = []
  if (options.category) query.push(`category=${options.category}`)
  if (options.search?.trim()) query.push(`search=${encodeURIComponent(options.search.trim())}`)
  return apiRequest<CoupleNote[]>({ path: `/journal/notes${query.length ? `?${query.join('&')}` : ''}`, token })
}
export function createCoupleNote (token: string, input: CoupleNoteInput) { return apiRequest<CoupleNote>({ path: '/journal/notes', method: 'POST', token, data: { ...input } }) }
export function updateCoupleNote (token: string, id: string, input: CoupleNoteInput) { return apiRequest<CoupleNote>({ path: `/journal/notes/${id}`, method: 'PATCH', token, data: { ...input } }) }
export function deleteCoupleNote (token: string, id: string) { return apiRequest<{ deleted: boolean }>({ path: `/journal/notes/${id}`, method: 'DELETE', token }) }
