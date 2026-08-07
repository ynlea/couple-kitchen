import { apiRequest } from './http'

export type ReleaseAnnouncementStatus = 'draft' | 'published' | 'withdrawn'

export interface ReleaseAnnouncement {
  id: string
  version: string
  title: string
  content: string
  status: ReleaseAnnouncementStatus
  publishedAt: string | null
  readAt: string | null
  createdAt: string
  updatedAt: string
}

interface AnnouncementListResponse {
  items: ReleaseAnnouncement[]
}

export function listPublishedAnnouncements(token: string, version?: string) {
  const query = version ? `?version=${encodeURIComponent(version)}` : ''
  return apiRequest<AnnouncementListResponse>({
    path: `/announcements${query}`,
    token
  })
}

export function markAnnouncementRead(token: string, announcementId: string) {
  return apiRequest<{ read: true }>({
    path: `/announcements/${encodeURIComponent(announcementId)}/read`,
    method: 'POST',
    token
  })
}
