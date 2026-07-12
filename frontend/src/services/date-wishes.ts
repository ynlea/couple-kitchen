import { apiRequest } from './http'
import type { DateWish, DateWishInput, DateWishStatus } from '../types/date-wish'

export function listDateWishes (token: string, options: { status?: DateWishStatus | null; search?: string } = {}) {
  const query: string[] = []
  if (options.status) query.push(`status=${options.status}`)
  if (options.search?.trim()) query.push(`search=${encodeURIComponent(options.search.trim())}`)
  return apiRequest<DateWish[]>({ path: `/journal/wishes${query.length ? `?${query.join('&')}` : ''}`, token })
}

export function createDateWish (token: string, input: DateWishInput) {
  return apiRequest<DateWish>({ path: '/journal/wishes', method: 'POST', token, data: { ...input } })
}

export function updateDateWish (token: string, wish: DateWish, input: DateWishInput) {
  return apiRequest<DateWish>({ path: `/journal/wishes/${wish.id}`, method: 'PATCH', token, data: { ...input, version: wish.version } })
}

export function completeDateWish (token: string, wish: DateWish) {
  return apiRequest<DateWish>({ path: `/journal/wishes/${wish.id}/complete`, method: 'POST', token, data: { version: wish.version } })
}

export function reopenDateWish (token: string, wish: DateWish) {
  return apiRequest<DateWish>({ path: `/journal/wishes/${wish.id}/reopen`, method: 'POST', token, data: { version: wish.version } })
}

export function deleteDateWish (token: string, wish: DateWish) {
  return apiRequest<{ deleted: boolean }>({ path: `/journal/wishes/${wish.id}?version=${wish.version}`, method: 'DELETE', token })
}

export function reorderDateWishes (token: string, wishes: DateWish[]) {
  return apiRequest<DateWish[]>({
    path: '/journal/wishes/order',
    method: 'PUT',
    token,
    data: { items: wishes.map(wish => ({ id: wish.id, version: wish.version })) }
  })
}
