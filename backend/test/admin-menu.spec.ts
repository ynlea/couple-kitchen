import { AdminMenuService } from '../src/admin/admin-menu.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('AdminMenuService', () => {
  it('returns active and archived household menu data for Web administration', async () => {
    const prisma = {
      dishCategory: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cat-1',
            name: 'Today',
            sortOrder: 0,
            archivedAt: null,
            createdAt: new Date('2026-07-05T08:00:00.000Z'),
            updatedAt: new Date('2026-07-05T08:00:00.000Z'),
            dishes: [
              {
                id: 'dish-1',
                categoryId: 'cat-1',
                name: 'Tomato Eggs',
                description: 'Soft eggs with tomato.',
                imageUrl: null,
                imageObjectKey: null,
                tags: ['quick'],
                sortOrder: 0,
                isActive: true,
                archivedAt: new Date('2026-07-05T09:00:00.000Z'),
                createdAt: new Date('2026-07-05T08:00:00.000Z'),
                updatedAt: new Date('2026-07-05T09:00:00.000Z')
              }
            ]
          }
        ])
      }
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma)

    const result = await service.listCategories('household-1')

    expect(result[0].dishes[0].archivedAt).toBe('2026-07-05T09:00:00.000Z')
    expect(prisma.dishCategory.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1'
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ],
      include: {
        dishes: {
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' }
          ]
        }
      }
    })
  })
})
