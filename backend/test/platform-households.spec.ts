import { NotFoundException } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { PlatformHouseholdsService } from '../src/admin/platform-households.service'
import { PrismaService } from '../src/prisma/prisma.service'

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
})
