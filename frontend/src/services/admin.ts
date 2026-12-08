import type {
  AdminCategory,
  AdminDish,
  BackendHealthStatus,
  CreateAdminCategoryPayload,
  CreateAdminDishPayload,
  HouseholdOverview,
  HouseholdOverviewWindowDays,
  OpenApiKeyCreated,
  OpenApiKeyItem,
  PlatformAnnouncement,
  PlatformAnnouncementsListResponse,
  PlatformAuditListResponse,
  PlatformFeatureFlags,
  PlatformHouseholdDetail,
  PlatformHouseholdsListResponse,
  PlatformOverview,
  PlatformUserItem,
  PlatformUsersListResponse,
  ReleaseAnnouncementStatus,
  UpdateAdminCategoryPayload,
  UpdateAdminDishPayload,
  UpdatePlatformHouseholdStorageQuotaPayload,
  UpdatePlatformHouseholdStorageQuotaResponse
} from '../types/admin'
import type { PlatformRole } from '../types/auth'
import { apiRequest } from './http'

function buildQueryString (params: Record<string, string | number | undefined>) {
  const parts: string[] = []
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined) return
    const text = String(value).trim()
    if (!text) return
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(text)}`)
  })
  return parts.length > 0 ? `?${parts.join('&')}` : ''
}

export function getAdminHouseholdOverview (
  token: string,
  windowDays: HouseholdOverviewWindowDays = 7
) {
  return apiRequest<HouseholdOverview>({
    path: `/admin/household/overview?windowDays=${windowDays}`,
    token
  })
}

export function getBackendHealth () {
  return apiRequest<BackendHealthStatus>({
    path: '/health'
  })
}

export function listAdminCategories (token: string) {
  return apiRequest<AdminCategory[]>({
    path: '/admin/menu/categories',
    token
  })
}

export function createAdminCategory (token: string, data: CreateAdminCategoryPayload) {
  return apiRequest<AdminCategory>({
    path: '/admin/menu/categories',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function updateAdminCategory (
  token: string,
  categoryId: string,
  data: UpdateAdminCategoryPayload
) {
  return apiRequest<AdminCategory>({
    path: `/admin/menu/categories/${encodeURIComponent(categoryId)}`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function listAdminDishes (token: string) {
  return apiRequest<AdminDish[]>({
    path: '/admin/menu/dishes',
    token
  })
}

export function createAdminDish (token: string, data: CreateAdminDishPayload) {
  return apiRequest<AdminDish>({
    path: '/admin/menu/dishes',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function updateAdminDish (
  token: string,
  dishId: string,
  data: UpdateAdminDishPayload
) {
  return apiRequest<AdminDish>({
    path: `/admin/menu/dishes/${encodeURIComponent(dishId)}`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function listOpenPlatformKeys (token: string) {
  return apiRequest<OpenApiKeyItem[]>({
    path: '/admin/open-platform/keys',
    token
  })
}

export function createOpenPlatformKey (
  token: string,
  data: { name: string; scopes: string[] }
) {
  return apiRequest<OpenApiKeyCreated>({
    path: '/admin/open-platform/keys',
    method: 'POST',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function updateOpenPlatformKey (
  token: string,
  keyId: string,
  data: { name?: string; scopes?: string[] }
) {
  return apiRequest<OpenApiKeyItem>({
    path: `/admin/open-platform/keys/${encodeURIComponent(keyId)}`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function deleteOpenPlatformKey (token: string, keyId: string) {
  return apiRequest<void>({
    path: `/admin/open-platform/keys/${encodeURIComponent(keyId)}`,
    method: 'DELETE',
    token
  })
}

export function getPlatformOverview (token: string) {
  return apiRequest<PlatformOverview>({
    path: '/admin/platform/overview',
    token
  })
}

export function listPlatformUsers (
  token: string,
  params: { query?: string; page?: number; pageSize?: number } = {}
) {
  const qs = buildQueryString(params)
  return apiRequest<PlatformUsersListResponse>({
    path: `/admin/platform/users${qs}`,
    token
  })
}

export function setPlatformUserRole (
  token: string,
  userId: string,
  role: PlatformRole
) {
  return apiRequest<{ user: PlatformUserItem }>({
    path: `/admin/platform/users/${encodeURIComponent(userId)}/platform-role`,
    method: 'POST',
    token,
    data: { role }
  })
}

export function listPlatformHouseholds (
  token: string,
  params: { query?: string; page?: number; pageSize?: number } = {}
) {
  const qs = buildQueryString(params)
  return apiRequest<PlatformHouseholdsListResponse>({
    path: `/admin/platform/households${qs}`,
    token
  })
}

export function getPlatformHouseholdDetail (token: string, householdId: string) {
  return apiRequest<PlatformHouseholdDetail>({
    path: `/admin/platform/households/${encodeURIComponent(householdId)}`,
    token
  })
}

export function updatePlatformHouseholdStorageQuota (
  token: string,
  householdId: string,
  data: UpdatePlatformHouseholdStorageQuotaPayload
) {
  return apiRequest<UpdatePlatformHouseholdStorageQuotaResponse>({
    path: `/admin/platform/households/${encodeURIComponent(householdId)}/storage-quota`,
    method: 'PATCH',
    token,
    data: data as unknown as Record<string, unknown>
  })
}

export function listPlatformAnnouncements (
  token: string,
  status?: ReleaseAnnouncementStatus
) {
  const qs = buildQueryString({ status })
  return apiRequest<PlatformAnnouncementsListResponse>({
    path: `/admin/platform/announcements${qs}`,
    token
  })
}

export function createPlatformAnnouncement (
  token: string,
  data: { version: string; title: string; content: string }
) {
  return apiRequest<PlatformAnnouncement>({
    path: '/admin/platform/announcements',
    method: 'POST',
    token,
    data
  })
}

export function updatePlatformAnnouncement (
  token: string,
  announcementId: string,
  data: { version?: string; title?: string; content?: string }
) {
  return apiRequest<PlatformAnnouncement>({
    path: `/admin/platform/announcements/${encodeURIComponent(announcementId)}`,
    method: 'PATCH',
    token,
    data
  })
}

export function publishPlatformAnnouncement (token: string, announcementId: string) {
  return apiRequest<PlatformAnnouncement>({
    path: `/admin/platform/announcements/${encodeURIComponent(announcementId)}/publish`,
    method: 'POST',
    token
  })
}

export function withdrawPlatformAnnouncement (token: string, announcementId: string) {
  return apiRequest<PlatformAnnouncement>({
    path: `/admin/platform/announcements/${encodeURIComponent(announcementId)}/withdraw`,
    method: 'POST',
    token
  })
}

export function listPlatformAuditLogs (
  token: string,
  params: { action?: string; page?: number; pageSize?: number } = {}
) {
  const qs = buildQueryString(params)
  return apiRequest<PlatformAuditListResponse>({
    path: `/admin/platform/audit-logs${qs}`,
    token
  })
}

export function getPlatformFeatureFlags (token: string) {
  return apiRequest<PlatformFeatureFlags>({
    path: '/admin/platform/feature-flags',
    token
  })
}

export function updatePlatformFeatureFlags (token: string, sharingEnabled: boolean) {
  return apiRequest<PlatformFeatureFlags>({
    path: '/admin/platform/feature-flags',
    method: 'PATCH',
    token,
    data: { sharingEnabled }
  })
}
