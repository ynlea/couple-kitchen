import { NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { MenuService } from '../src/menu/menu.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('MenuService', () => {
  it('rejects users without a household', async () => {
    const service = new MenuService(
      {} as PrismaService,
      {
        getCurrentMembershipForUserId: jest.fn().mockResolvedValue(null),
      } as unknown as CurrentSessionService,
    )

    await expect(service.listCategories('user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('returns household categories with active non-archived dishes', async () => {
    const prisma = {
      dishCategory: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'today',
            name: 'Today',
            dishes: [
              {
                id: 'tomato-eggs',
                name: 'Tomato Eggs',
                description: 'Soft eggs with tomato.',
                imageUrl: 'https://example.com/tomato.jpg',
                tags: ['quick'],
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaService
    const service = new MenuService(prisma, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: 'owner',
      }),
    } as unknown as CurrentSessionService)

    const result = await service.listCategories('user-1')

    expect(result).toEqual([
      {
        id: 'today',
        name: 'Today',
        dishes: [
          {
            id: 'tomato-eggs',
            name: 'Tomato Eggs',
            description: 'Soft eggs with tomato.',
            imageUrl: 'https://example.com/tomato.jpg',
            tags: ['quick'],
          },
        ],
      },
    ])
    expect(prisma.dishCategory.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        archivedAt: null,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        dishes: {
          where: {
            isActive: true,
            archivedAt: null,
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    })
  })

  it('returns an ordered gallery for an accessible household dish', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'dish-1',
          name: 'Tomato Eggs',
          description: 'Soft eggs with tomato.',
          imageUrl: 'https://example.com/cover.jpg',
          tags: ['quick'],
          images: [
            {
              id: 'image-1',
              imageUrl: 'https://example.com/cover.jpg',
              sortOrder: 0,
            },
            {
              id: 'image-2',
              imageUrl: 'https://example.com/detail.jpg',
              sortOrder: 1,
            },
          ],
        }),
      },
    } as unknown as PrismaService
    const service = new MenuService(prisma, createSessionService())

    const result = await service.getDishDetail('user-1', 'dish-1')

    expect(result.images).toEqual([
      {
        id: 'image-1',
        imageUrl: 'https://example.com/cover.jpg',
        sortOrder: 0,
      },
      {
        id: 'image-2',
        imageUrl: 'https://example.com/detail.jpg',
        sortOrder: 1,
      },
    ])
    expect(prisma.dish.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'dish-1',
        isActive: true,
        archivedAt: null,
        category: {
          householdId: 'household-1',
          archivedAt: null,
        },
      },
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
      },
    })
  })

  it('hides missing, inactive, archived, and cross-household dish details', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService
    const service = new MenuService(prisma, createSessionService())

    await expect(
      service.getDishDetail('user-1', 'unavailable-dish'),
    ).rejects.toBeInstanceOf(NotFoundException)
  })
})

function createSessionService() {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner',
    }),
  } as unknown as CurrentSessionService
}
