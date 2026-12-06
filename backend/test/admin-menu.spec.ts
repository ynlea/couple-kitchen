import { BadRequestException } from '@nestjs/common'
import { AdminMenuService } from '../src/admin/admin-menu.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('AdminMenuService', () => {
  it('returns active and archived household menu data with ordered images', async () => {
    const prisma = {
      dishCategory: {
        findMany: jest.fn().mockResolvedValue([createCategory()]),
      },
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    const result = await service.listCategories('household-1')

    expect(result[0].dishes[0]).toEqual(
      expect.objectContaining({
        archivedAt: '2026-07-05T09:00:00.000Z',
        images: [
          expect.objectContaining({
            id: 'image-1',
            sortOrder: 0,
          }),
        ],
      }),
    )
    expect(prisma.dishCategory.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        dishes: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            images: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
            recipe: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    })
  })

  it('rejects duplicate explicit gallery images before opening a transaction', async () => {
    const prisma = {
      dishCategory: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      $transaction: jest.fn(),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await expect(
      service.createDish('household-1', {
        categoryId: 'cat-1',
        name: 'Tomato Eggs',
        images: [
          {
            imageUrl:
              ' http://assets/households/household-1/dish-images/dish.jpg ',
          },
          {
            imageUrl: 'https://untrusted.example/dish.jpg',
            imageObjectKey: 'households/household-1/dish-images/dish.jpg',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects image objects outside the current household', async () => {
    const prisma = {
      dishCategory: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      $transaction: jest.fn(),
    } as unknown as PrismaService
    const uploadsService = createUploadsService({
      findScopedObject: jest.fn().mockResolvedValue(null),
    })
    const service = new AdminMenuService(prisma, uploadsService)

    await expect(
      service.createDish('household-1', {
        categoryId: 'cat-1',
        name: 'Tomato Eggs',
        images: [
          {
            imageUrl: 'https://untrusted.example/dish.jpg',
            imageObjectKey: 'households/other/dish-images/dish.jpg',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(uploadsService.findScopedObject).toHaveBeenCalledWith(
      'household-1',
      'households/other/dish-images/dish.jpg',
    )
  })

  it('rejects a seventh explicit gallery image before opening a transaction', async () => {
    const prisma = {
      dishCategory: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      $transaction: jest.fn(),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await expect(
      service.createDish('household-1', {
        categoryId: 'cat-1',
        name: 'Tomato Eggs',
        images: Array.from({ length: 7 }, (_, index) => ({
          imageUrl: `https://example.com/dish-${index}.jpg`,
        })),
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('atomically creates an ordered gallery and derives the legacy cover URL', async () => {
    const tx = createTransaction()
    const prisma = {
      dishCategory: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    const result = await service.createDish('household-1', {
      categoryId: 'cat-1',
      name: ' Tomato Eggs ',
      images: [
        {
          imageUrl: 'https://untrusted.example/dish.jpg',
          imageObjectKey: 'households/household-1/dish-images/dish.jpg',
        },
      ],
    })

    expect(result.images).toHaveLength(1)
    expect(tx.dish.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Tomato Eggs',
          imageUrl: 'http://assets/households/household-1/dish-images/dish.jpg',
          imageObjectKey: 'households/household-1/dish-images/dish.jpg',
        }),
      }),
    )
    expect(tx.dishImage.createMany).toHaveBeenCalledWith({
      data: [
        {
          dishId: 'dish-1',
          imageUrl: 'http://assets/households/household-1/dish-images/dish.jpg',
          imageObjectKey: 'households/household-1/dish-images/dish.jpg',
          sortOrder: 0,
        },
      ],
    })
  })

  it('keeps later gallery images when a legacy client replaces only the cover', async () => {
    const existingDish = createDish({
      images: [
        createImage(),
        createImage({
          id: 'image-2',
          imageUrl: 'https://example.com/second.jpg',
          sortOrder: 1,
        }),
      ],
    })
    const tx = createTransaction({
      finalDish: createDish({
        imageUrl: 'https://example.com/new-cover.jpg',
        imageObjectKey: null,
        images: [
          createImage({
            imageUrl: 'https://example.com/new-cover.jpg',
            imageObjectKey: null,
          }),
          createImage({
            id: 'image-2',
            imageUrl: 'https://example.com/second.jpg',
            sortOrder: 1,
          }),
        ],
      }),
    })
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(existingDish),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await service.updateDish('household-1', 'dish-1', {
      imageUrl: 'https://example.com/new-cover.jpg',
    })

    expect(tx.dish.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          imageUrl: 'https://example.com/new-cover.jpg',
          imageObjectKey: null,
        }),
      }),
    )
    expect(tx.dishImage.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          imageUrl: 'https://example.com/new-cover.jpg',
          sortOrder: 0,
        }),
        expect.objectContaining({
          imageUrl: 'https://example.com/second.jpg',
          sortOrder: 1,
        }),
      ],
    })
  })

  it('clears gallery rows and compatibility cover for an explicit empty array', async () => {
    const tx = createTransaction({
      finalDish: createDish({
        imageUrl: null,
        imageObjectKey: null,
        images: [],
      }),
    })
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(createDish()),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    const result = await service.updateDish('household-1', 'dish-1', {
      images: [],
    })

    expect(tx.dish.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          imageUrl: null,
          imageObjectKey: null,
        }),
      }),
    )
    expect(tx.dishImage.deleteMany).toHaveBeenCalledWith({
      where: { dishId: 'dish-1' },
    })
    expect(tx.dishImage.createMany).not.toHaveBeenCalled()
    expect(result.images).toEqual([])
  })

  it('aborts the transaction callback when gallery recreation fails', async () => {
    const tx = createTransaction()
    tx.dishImage.createMany.mockRejectedValue(new Error('gallery write failed'))
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(createDish()),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await expect(
      service.updateDish('household-1', 'dish-1', {
        name: 'Updated dish',
        images: [{ imageUrl: 'https://example.com/new-cover.jpg' }],
      }),
    ).rejects.toThrow('gallery write failed')

    expect(tx.dish.update).toHaveBeenCalled()
    expect(tx.dishImage.deleteMany).toHaveBeenCalled()
    expect(tx.dish.findUniqueOrThrow).not.toHaveBeenCalled()
  })

  it('does not touch gallery rows when an ordinary dish update fails', async () => {
    const tx = createTransaction()
    tx.dish.update.mockRejectedValue(new Error('database failure'))
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(createDish()),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await expect(
      service.updateDish('household-1', 'dish-1', {
        name: 'Updated dish',
      }),
    ).rejects.toThrow('database failure')

    expect(tx.dishImage.deleteMany).not.toHaveBeenCalled()
  })

  it('archives or permanently deletes empty categories and blocks non-empty permanent delete', async () => {
    const deleteFn = jest.fn().mockResolvedValue({ id: 'cat-1' })
    const dishCount = jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(0)
    const prisma = {
      dishCategory: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cat-1' }),
        update: jest.fn().mockResolvedValue({
          ...createCategory(),
          archivedAt: new Date('2026-12-06T00:00:00.000Z'),
        }),
        delete: deleteFn,
      },
      dish: {
        count: dishCount,
      },
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    const archived = await service.deleteCategory('household-1', 'cat-1', false)
    expect(archived.archived).toBe(true)
    expect(archived.deleted).toBe(false)
    expect(deleteFn).not.toHaveBeenCalled()

    await expect(
      service.deleteCategory('household-1', 'cat-1', true),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(deleteFn).not.toHaveBeenCalled()

    const deleted = await service.deleteCategory('household-1', 'cat-1', true)
    expect(deleted).toEqual({
      deleted: true,
      archived: false,
      categoryId: 'cat-1',
    })
    expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'cat-1' } })
  })

  it('archives or permanently deletes unreferenced dishes and blocks dishes with order/review history', async () => {
    const deleteFn = jest.fn().mockResolvedValue({ id: 'dish-1' })
    const orderItemCount = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0)
    const reviewCount = jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(0)
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(createDish()),
        delete: deleteFn,
      },
      orderItem: { count: orderItemCount },
      dishReview: { count: reviewCount },
    } as unknown as PrismaService
    const service = new AdminMenuService(prisma, createUploadsService())

    await expect(
      service.deleteDish('household-1', 'dish-1', true),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(deleteFn).not.toHaveBeenCalled()

    const deleted = await service.deleteDish('household-1', 'dish-1', true)
    expect(deleted).toEqual({
      deleted: true,
      archived: false,
      dishId: 'dish-1',
    })
    expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'dish-1' } })
  })
})

function createUploadsService(overrides: Partial<UploadsService> = {}) {
  return {
    findScopedObject: jest.fn().mockResolvedValue({
      objectKey: 'households/household-1/dish-images/dish.jpg',
    }),
    getPublicUrl: jest.fn((key: string) => `http://assets/${key}`),
    ...overrides,
  } as unknown as UploadsService
}

function createTransaction(
  options: { finalDish?: ReturnType<typeof createDish> } = {},
) {
  return {
    dish: {
      create: jest.fn().mockResolvedValue({ id: 'dish-1' }),
      update: jest.fn().mockResolvedValue({ id: 'dish-1' }),
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue(options.finalDish ?? createDish()),
    },
    dishImage: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  }
}

function createCategory() {
  return {
    id: 'cat-1',
    name: 'Today',
    sortOrder: 0,
    archivedAt: null,
    createdAt: new Date('2026-07-05T08:00:00.000Z'),
    updatedAt: new Date('2026-07-05T08:00:00.000Z'),
    dishes: [createDish()],
  }
}

function createDish(overrides: Record<string, unknown> = {}) {
  return {
    id: 'dish-1',
    categoryId: 'cat-1',
    name: 'Tomato Eggs',
    description: 'Soft eggs with tomato.',
    imageUrl: 'https://example.com/dish.jpg',
    imageObjectKey: 'households/household-1/dish-images/dish.jpg',
    tags: ['quick'],
    sortOrder: 0,
    isActive: true,
    archivedAt: new Date('2026-07-05T09:00:00.000Z'),
    createdAt: new Date('2026-07-05T08:00:00.000Z'),
    updatedAt: new Date('2026-07-05T09:00:00.000Z'),
    images: [createImage()],
    ...overrides,
  }
}

function createImage(overrides: Record<string, unknown> = {}) {
  return {
    id: 'image-1',
    dishId: 'dish-1',
    imageUrl: 'https://example.com/dish.jpg',
    imageObjectKey: 'households/household-1/dish-images/dish.jpg',
    sortOrder: 0,
    createdAt: new Date('2026-07-05T08:00:00.000Z'),
    updatedAt: new Date('2026-07-05T08:00:00.000Z'),
    ...overrides,
  }
}
