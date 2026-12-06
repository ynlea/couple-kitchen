import { NotFoundException } from '@nestjs/common'
import { HouseholdRole, StorageTier } from '@prisma/client'
import { PlatformHouseholdsService } from '../src/admin/platform-households.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { BYTES_PER_GB, BYTES_PER_MB } from '../src/uploads/storage-quota.constants'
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
      fromSnapshot: { tier: StorageTier.free, expiresAt: null, bonusBytes: 0 },
      toSnapshot: {
        tier: StorageTier.basic_2gb,
        expiresAt: '2027-01-05T00:00:00.000Z',
        bonusBytes: 100 * BYTES_PER_MB
      },
      summary: {
        usedBytes: 1024,
        limitBytes: 2 * BYTES_PER_GB + 100 * BYTES_PER_MB,
        baseLimitBytes: 2 * BYTES_PER_GB,
        bonusBytes: 100 * BYTES_PER_MB,
        remainingBytes: 2 * BYTES_PER_GB + 100 * BYTES_PER_MB - 1024,
        usagePercent: 0,
        isNearLimit: false,
        isOverLimit: false,
        imageCount: 1,
        tier: StorageTier.basic_2gb,
        configuredTier: StorageTier.basic_2gb,
        tierLabel: '2 GB 扩容',
        expiresAt: '2027-01-05T00:00:00.000Z',
        isExpired: false,
        plans: []
      }
    })

    const storageQuotaService = { adjustHouseholdStorageQuota } as unknown as StorageQuotaService
    const service = new PlatformHouseholdsService(prisma, storageQuotaService)

    const result = await service.updateHouseholdStorageQuota(
      'admin-1',
      'hh-1',
      {
        mode: 'grant',
        tier: StorageTier.basic_2gb,
        durationDays: 30,
        bonusMb: 100,
        note: '内测赠送'
      },
      { ip: '127.0.0.1', userAgent: 'jest' }
    )

    expect(adjustHouseholdStorageQuota).toHaveBeenCalledWith(expect.objectContaining({
      householdId: 'hh-1',
      actorUserId: 'admin-1',
      mode: 'grant',
      tier: StorageTier.basic_2gb,
      durationDays: 30,
      bonusBytes: 100 * BYTES_PER_MB,
      note: '内测赠送'
    }))
    expect(auditCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        actorUserId: 'admin-1',
        action: 'update_household_storage_quota',
        ip: '127.0.0.1'
      })
    }))
    expect(result.storage.tier).toBe(StorageTier.basic_2gb)
  })
})
