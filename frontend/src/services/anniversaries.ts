import { apiRequest } from './http'
import type { Anniversary, AnniversaryInput } from '../types/anniversary'
export function listAnniversaries (token: string) { return apiRequest<Anniversary[]>({ path: '/journal/anniversaries', token }) }
export function createAnniversary (token: string, input: AnniversaryInput) { return apiRequest<Anniversary>({ path: '/journal/anniversaries', method: 'POST', token, data: { ...input } }) }
export function updateAnniversary (token: string, item: Anniversary, input: AnniversaryInput) { return apiRequest<Anniversary>({ path: `/journal/anniversaries/${item.id}`, method: 'PATCH', token, data: { ...input, version: item.version } }) }
export function deleteAnniversary (token: string, item: Anniversary) { return apiRequest<{ deleted: boolean }>({ path: `/journal/anniversaries/${item.id}?version=${item.version}`, method: 'DELETE', token }) }
