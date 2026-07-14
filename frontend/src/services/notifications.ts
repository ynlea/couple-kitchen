import { apiRequest } from './http'

export type NotificationKind = 'anniversary_reminder' | 'health_cycle_reminder' | 'medicine_restock_reminder' | 'couple_note_reminder' | 'work_task_completion'
export type NotificationSyncStatus = 'accepted' | 'rejected' | 'ban' | 'filter'
export type NotificationWechatStatus = 'ready' | 'partial' | 'depleted' | 'blocked' | 'missing' | 'unknown'

export interface NotificationPreferenceQuietHours {
  start: string
  end: string
}

export interface NotificationPreferenceWechat {
  status: NotificationWechatStatus
  hint: string
  keepChoice: boolean
}

export interface NotificationGrantSummary {
  kind: NotificationKind
  templateId: string
  status: 'accepted' | 'rejected' | 'none'
  availableCount: number
}

export interface NotificationPreferencesResponse {
  enabled: boolean
  effectiveEnabled: boolean
  workTaskEnabled: boolean
  anniversaryOffsets: number[]
  periodStartOffsets: number[]
  medicineRemainingDays: number[]
  quietHoursEnabled: boolean
  quietHours: NotificationPreferenceQuietHours
  wechat: NotificationPreferenceWechat
  grants: NotificationGrantSummary[]
  wechatSyncedAt: string | null
  updatedAt: string
}

export interface UpdateNotificationPreferencesPayload {
  enabled?: boolean
  workTaskEnabled?: boolean
  anniversaryOffsets?: number[]
  periodStartOffsets?: number[]
  medicineRemainingDays?: number[]
  quietHoursEnabled?: boolean
  quietHours?: NotificationPreferenceQuietHours
}

export interface SyncNotificationPreferencesPayload {
  templateStatuses?: Array<{
    kind: NotificationKind
    status: NotificationSyncStatus
  }>
  keepChoice?: boolean
}

export function getNotificationPreferences (token: string) {
  return apiRequest<NotificationPreferencesResponse>({ path: '/notifications/preferences', token })
}

export function updateNotificationPreferences (token: string, data: UpdateNotificationPreferencesPayload) {
  return apiRequest<NotificationPreferencesResponse>({ path: '/notifications/preferences', method: 'PATCH', token, data: { ...data } })
}

export function syncNotificationPreferences (token: string, data: SyncNotificationPreferencesPayload) {
  return apiRequest<NotificationPreferencesResponse>({ path: '/notifications/preferences/sync', method: 'POST', token, data: { ...data } })
}

export function getNotificationTemplateConfig (token: string, kind: NotificationKind) {
  return apiRequest<{ kind: NotificationKind; templateId: string | null }>({ path: `/notifications/subscriptions/${kind}/config`, token })
}

export function saveNotificationSubscriptionGrant (token: string, kind: NotificationKind, status: 'accepted' | 'rejected') {
  return apiRequest({ path: `/notifications/subscriptions/${kind}/grant`, method: 'POST', token, data: { status } })
}

export function saveNotificationSubscriptionGrants (
  token: string,
  items: Array<{ kind: NotificationKind; status: 'accepted' | 'rejected' }>
) {
  return apiRequest<{ count: number }>({
    path: '/notifications/subscriptions/grants',
    method: 'POST',
    token,
    data: { items }
  })
}

export function sendTestNotification (token: string, kind: NotificationKind) {
  return apiRequest<{ deliveryId: string; status: string }>({ path: `/notifications/subscriptions/${kind}/test`, method: 'POST', token })
}
