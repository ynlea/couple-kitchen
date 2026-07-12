import { apiRequest } from './http'

export type NotificationKind = 'anniversary_reminder' | 'health_cycle_reminder' | 'medicine_restock_reminder'

export function getNotificationTemplateConfig (token: string, kind: NotificationKind) {
  return apiRequest<{ kind: NotificationKind; templateId: string | null }>({ path: `/notifications/subscriptions/${kind}/config`, token })
}

export function saveNotificationSubscriptionGrant (token: string, kind: NotificationKind, status: 'accepted' | 'rejected') {
  return apiRequest({ path: `/notifications/subscriptions/${kind}/grant`, method: 'POST', token, data: { status } })
}

export function sendTestNotification (token: string, kind: NotificationKind) {
  return apiRequest<{ deliveryId: string; status: string }>({ path: `/notifications/subscriptions/${kind}/test`, method: 'POST', token })
}
