import { ConflictException } from '@nestjs/common'
import { ReleaseAnnouncementStatus } from '@prisma/client'
import { AnnouncementsService } from '../src/announcements/announcements.service'
import { PrismaService } from '../src/prisma/prisma.service'

function announcement(overrides: Record<string, unknown> = {}) {
  return {
    id: 'announcement-1',
    version: '1.0.1',
    title: '这次更新了什么',
    content: '新增公告管理。',
    status: ReleaseAnnouncementStatus.published,
    publishedAt: new Date('2026-08-07T08:00:00.000Z'),
    createdAt: new Date('2026-08-07T07:00:00.000Z'),
    updatedAt: new Date('2026-08-07T08:00:00.000Z'),
    createdByUserId: 'admin-1',
    updatedByUserId: 'admin-1',
    publishedByUserId: 'admin-1',
    ...overrides
  }
}

describe('AnnouncementsService', () => {
  it('returns only published announcements and joins account-level read state', async () => {
    const findMany = jest.fn().mockResolvedValue([announcement()])
    const readFindMany = jest.fn().mockResolvedValue([
      {
        announcementId: 'announcement-1',
        readAt: new Date('2026-08-07T09:00:00.000Z')
      }
    ])
    const service = new AnnouncementsService({
      releaseAnnouncement: { findMany },
      releaseAnnouncementRead: { findMany: readFindMany }
    } as unknown as PrismaService)

    const result = await service.listPublished('user-1', { version: '1.0.1' })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        status: ReleaseAnnouncementStatus.published,
        version: '1.0.1'
      }
    }))
    expect(result.items[0]).toEqual(expect.objectContaining({
      id: 'announcement-1',
      readAt: '2026-08-07T09:00:00.000Z'
    }))
  })

  it('records the same user and announcement idempotently', async () => {
    const upsert = jest.fn().mockResolvedValue({})
    const service = new AnnouncementsService({
      releaseAnnouncement: {
        findFirst: jest.fn().mockResolvedValue({ id: 'announcement-1' })
      },
      releaseAnnouncementRead: { upsert }
    } as unknown as PrismaService)

    await expect(service.markRead('user-1', 'announcement-1')).resolves.toEqual({ read: true })
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        announcementId_userId: {
          announcementId: 'announcement-1',
          userId: 'user-1'
        }
      }
    }))
  })

  it('does not publish two announcements for the same version', async () => {
    const service = new AnnouncementsService({
      releaseAnnouncement: {
        findUnique: jest.fn().mockResolvedValue(announcement({ status: ReleaseAnnouncementStatus.draft })),
        findFirst: jest.fn().mockResolvedValue({ id: 'announcement-old' })
      }
    } as unknown as PrismaService)

    await expect(service.publish('admin-1', 'announcement-1'))
      .rejects.toBeInstanceOf(ConflictException)
  })
})
