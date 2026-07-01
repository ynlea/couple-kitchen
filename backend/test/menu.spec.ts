import { NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { MenuService } from '../src/menu/menu.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('MenuService', () => {
  it('rejects users without a household', async () => {
    const service = new MenuService({} as PrismaService, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue(null)
    } as unknown as CurrentSessionService)

    await expect(service.listCategories('user-1')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('returns system categories with active dishes', async () => {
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
                tags: ['quick']
              }
            ]
          }
        ])
      }
    } as unknown as PrismaService
    const service = new MenuService(prisma, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: 'owner'
      })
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
            tags: ['quick']
          }
        ]
      }
    ])
    expect(prisma.dishCategory.findMany).toHaveBeenCalledWith({
      where: {
        householdId: null,
        id: {
          in: expect.arrayContaining(['today', 'home'])
        }
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ],
      include: {
        dishes: {
          where: {
            isActive: true
          },
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' }
          ]
        }
      }
    })
  })
})
