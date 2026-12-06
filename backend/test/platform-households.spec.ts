import { NotFoundException } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { PlatformHouseholdsService } from '../src/admin/platform-households.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { BYTES_PER_GB, DEFAULT_STORAGE_QUOTA_BYTES } from '../src/uploads/storage-quota.constants'
import { StorageQuotaService } from '../src/uploads/storage-quota.service'

describe('PlatformHouseholdsService', () => {
  const createdAt = new Date('2026-07-01T00:00:00.000Z')
  const updatedAt = new Date('2026-07-02T00:00:00.000Z')

  it('lists households with pagination and search filter', async () => {
    const prisma = {
      household: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'hh-1',
            name: 'Home A',
            inviteCode: 'ABC123',
            timezone: 'Asia/Shanghai',
            createdAt,
            updatedAt,
            _count: { members: 2 }
          }
        ])
      }
    } as unknown as PrismaService

    const service = new PlatformHouseholdsService(prisma)
    const result = await service.listHouseholds({
      query: 'Home',
      page: 1,
      pageSize: 20
    })

    expect(prisma.household.count).toHaveBeenCalledWith({
      where: {
        OR: [
          { name: { contains: 'Home', mode: 'insensitive' } },
          { inviteCode: { contains: 'Home', mode: 'insensitive' } },
          { id: 'Home' }
        ]
      }
    })
    expect(prisma.household.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20,
      orderBy: { createdAt: 'desc' }
    }))
    expect(result.total).toBe(1)
    expect(result.items[0]).toMatchObject({
      id: 'hh-1',
      name: 'Home A',
      inviteCode: 'ABC123',
      timezone: 'Asia/Shanghai',
      memberCount: 2,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString()
    })
  })

  it('returns household detail with members and orderCount', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'hh-1',
          name: 'Home A',
          inviteCode: 'ABC123',
          timezone: 'Asia/Shanghai',
          createdAt,
          updatedAt,
          members: [
            {
              role: HouseholdRole.owner,
              createdAt,
              user: {
                id: 'user-1',
                nickname: 'Owner',
                email: 'owner@example.com'
              }
            },
            {
              role: HouseholdRole.member,
              createdAt: updatedAt,
              user: {
                id: 'user-2',
                nickname: null,
                email: null
              }
            }
          ],
          _count: {
            members: 2,
            orders: 5
          }
        })
      }
    } as unknown as PrismaService

    const service = new PlatformHouseholdsService(prisma)
    const result = await service.getHousehold('hh-1')

    expect(prisma.household.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'hh-1' }
    }))
    expect(result).toMatchObject({
      id: 'hh-1',
      memberCount: 2,
      orderCount: 5
    })
    expect(result.members).toEqual([
      {
        userId: 'user-1',
        nickname: 'Owner',
        email: 'owner@example.com',
        role: HouseholdRole.owner,
        joinedAt: createdAt.toISOString()
      },
      {
        userId: 'user-2',
        nickname: null,
        email: null,
        role: HouseholdRole.member,
        joinedAt: updatedAt.toISOString()
      }
    ])
  })

  it('throws when household is missing', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService

    const service = new PlatformHouseholdsService(prisma)

    await expect(service.getHousehold('missing')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('updates household storage quota and writes platform admin audit log', async () => {
    const auditCreate = jest.fn().mockResolvedValue({ id: 'audit-1' })
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({ id: 'hh-1', name: 'Home A' })
      },
      platformAdminAuditLog: {
        create: auditCreate
      }
    } as unknown as PrismaService

    const adjustHouseholdStorageQuota = jest.fn().mockResolvedValue({
      fromSnapshot: { quotaBytes: null },
      toSnapshot: { quotaBytes: 5 * BYTES_PER_GB },
      summary: {
        usedBytes: 1024,
        limitBytes: 5 * BYTES_PER_GB,
        defaultLimitBytes: DEFAULT_STORAGE_QUOTA_BYTES,
        isCustomQuota: true,
        remainingBytes: 5 * BYTES_PER_GB - 1024,
        usagePercent: 0,
        isNearLimit: false,
        isOverLimit: false,
        imageCount: 1
      }
    })

    const storageQuotaService = { adjustHouseholdStorageQuota } as unknown as StorageQuotaService
    const service = new PlatformHouseholdsService(prisma, storageQuotaService)

    const result = await service.updateHouseholdStorageQuota(
      'admin-1',
      'hh-1',
      {
        quotaMb: 5120,
        note: '专属空间'
      },
      { ip: '127.0.0.1', userAgent: 'jest' }
    )

    expect(adjustHouseholdStorageQuota).toHaveBeenCalledWith({
      householdId: 'hh-1',
      actorUserId: 'admin-1',
      quotaBytes: 5 * BYTES_PER_GB,
      note: '专属空间'
    })
    expect(auditCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        actorUserId: 'admin-1',
        action: 'update_household_storage_quota',
        ip: '127.0.0.1'
      })
    }))
    expect(result.storage.limitBytes).toBe(5 * BYTES_PER_GB)
    expect(result.storage.isCustomQuota).toBe(true)
  })
})
