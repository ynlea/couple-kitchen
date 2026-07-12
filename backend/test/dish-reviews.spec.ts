import { BadRequestException, NotFoundException } from '@nestjs/common'
import { DishReviewRating } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { DishReviewsService } from '../src/dish-reviews/dish-reviews.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('DishReviewsService', () => {
  it('rejects empty reviews', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(
          createOrderItem({
            review: null,
          }),
        ),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    await expect(
      service.upsertReviewForOrderItem('user-1', 'item-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects order items outside the current household', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    await expect(
      service.upsertReviewForOrderItem('user-1', 'item-2', {
        rating: DishReviewRating.like,
      }),
    ).rejects.toBeInstanceOf(NotFoundException)

    expect(prisma.orderItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'item-2',
          order: {
            householdId: 'household-1',
          },
        },
      }),
    )
  })

  it('rejects uploaded objects outside the current household', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(
          createOrderItem({
            review: null,
          }),
        ),
      },
    } as unknown as PrismaService
    const uploadsService = createUploadsService({
      findScopedObject: jest.fn().mockResolvedValue(null),
    })
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      uploadsService,
      createProjectionService(),
    )

    await expect(
      service.upsertReviewForOrderItem('user-1', 'item-1', {
        photoObjectKey: 'households/other/photo.jpg',
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    expect(uploadsService.findScopedObject).toHaveBeenCalledWith(
      'household-1',
      'households/other/photo.jpg',
    )
  })

  it('upserts a household-scoped review for an order item', async () => {
    const orderItem = createOrderItem({
      review: null,
    })
    const dishReview = {
      upsert: jest.fn().mockResolvedValue(
        createReview({
          photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
          photoUrl: 'http://assets/photo.jpg',
          rating: DishReviewRating.like,
          note: 'Keep this one.',
          orderItem,
        }),
      ),
    }
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(orderItem),
      },
      dishReview,
      $transaction: jest.fn().mockImplementation(async callback => callback({
        dishReview,
      })),
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const projector = createProjectionService()
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      uploadsService,
      projector,
    )

    const result = await service.upsertReviewForOrderItem('user-1', 'item-1', {
      photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
      rating: DishReviewRating.like,
      note: ' Keep this one. ',
    })

    expect(result).toEqual(
      expect.objectContaining({
        orderItemId: 'item-1',
        dishId: 'dish-1',
        dishName: 'Tomato Eggs',
        photoUrl: 'http://assets/photo.jpg',
        rating: DishReviewRating.like,
        note: 'Keep this one.',
      }),
    )
    expect(prisma.dishReview.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          householdId: 'household-1',
          orderId: 'order-1',
          orderItemId: 'item-1',
          dishId: 'dish-1',
          photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
          photoUrl: 'http://assets/photo.jpg',
          rating: DishReviewRating.like,
          note: 'Keep this one.',
        }),
      }),
    )
    expect(projector.projectReview).toHaveBeenCalledWith(expect.objectContaining({ dishReview }), expect.objectContaining({ id: 'review-1' }))
  })

  it('lists dish review history for the current household', async () => {
    const review = createReview()
    const prisma = {
      dishReview: {
        findMany: jest.fn().mockResolvedValue([review]),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    const result = await service.listReviewsForDish('user-1', 'dish-1')

    expect(result).toHaveLength(1)
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: 'review-1',
        dishId: 'dish-1',
        dishName: 'Tomato Eggs',
      }),
    )
    expect(prisma.dishReview.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        dishId: 'dish-1',
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        orderItem: true,
      },
    })
  })

  it('returns real summary totals and the most recent three reviews', async () => {
    const recent = [
      createReview({ id: 'review-3', rating: null }),
      createReview({ id: 'review-2', rating: DishReviewRating.like }),
      createReview({ id: 'review-1', rating: DishReviewRating.adjust }),
    ]
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1' }),
      },
      dishReview: {
        count: jest.fn().mockResolvedValue(8),
        groupBy: jest.fn().mockResolvedValue([
          { rating: DishReviewRating.like, _count: { _all: 4 } },
          { rating: DishReviewRating.normal, _count: { _all: 1 } },
          { rating: DishReviewRating.adjust, _count: { _all: 2 } },
          { rating: null, _count: { _all: 1 } },
        ]),
        findMany: jest.fn().mockResolvedValue(recent),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    const result = await service.getReviewSummary('user-1', 'dish-1', 3)

    expect(result.summary).toEqual({
      total: 8,
      like: 4,
      normal: 1,
      adjust: 2,
    })
    expect(result.recent).toHaveLength(3)
    expect(prisma.dishReview.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        dishId: 'dish-1',
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 3,
      include: {
        orderItem: true,
      },
    })
  })

  it('paginates equal timestamps with an opaque updatedAt and id cursor', async () => {
    const page = Array.from({ length: 21 }, (_, index) =>
      createReview({
        id: `review-${String(30 - index).padStart(2, '0')}`,
        updatedAt: new Date('2026-07-01T12:30:00.000Z'),
      }),
    )
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce([])
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1' }),
      },
      dishReview: {
        findMany,
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    const first = await service.getReviewPage('user-1', 'dish-1', {
      limit: 20,
      rating: DishReviewRating.like,
    })

    expect(first.items).toHaveLength(20)
    expect(first.hasMore).toBe(true)
    expect(first.nextCursor).toEqual(expect.any(String))

    await service.getReviewPage('user-1', 'dish-1', {
      limit: 20,
      rating: DishReviewRating.like,
      cursor: first.nextCursor ?? undefined,
    })

    expect(findMany).toHaveBeenLastCalledWith({
      where: {
        householdId: 'household-1',
        dishId: 'dish-1',
        rating: DishReviewRating.like,
        OR: [
          { updatedAt: { lt: new Date('2026-07-01T12:30:00.000Z') } },
          {
            updatedAt: new Date('2026-07-01T12:30:00.000Z'),
            id: { lt: 'review-11' },
          },
        ],
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 21,
      include: {
        orderItem: true,
      },
    })
  })

  it('rejects malformed review cursors', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1' }),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    await expect(
      service.getReviewPage('user-1', 'dish-1', {
        cursor: 'not-a-valid-cursor',
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('hides inaccessible dishes from new review history endpoints', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService
    const service = new DishReviewsService(
      prisma,
      createSessionService(),
      createUploadsService(),
      createProjectionService(),
    )

    await expect(
      service.getReviewSummary('user-1', 'dish-other', 3),
    ).rejects.toBeInstanceOf(NotFoundException)
    expect(prisma.dish.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'dish-other',
        isActive: true,
        archivedAt: null,
        category: {
          householdId: 'household-1',
          archivedAt: null,
        },
      },
      select: {
        id: true,
      },
    })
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

function createUploadsService(overrides: Partial<UploadsService> = {}) {
  return {
    findScopedObject: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      bucket: 'couple-meal',
      objectKey: 'households/household-1/dish-reviews/photo.jpg',
    }),
    getPublicUrl: jest.fn().mockReturnValue('http://assets/photo.jpg'),
    ...overrides,
  } as unknown as UploadsService
}

function createProjectionService () {
  return { projectReview: jest.fn().mockResolvedValue(undefined) } as unknown as JournalEventProjectionService
}

function createOrderItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 'item-1',
    orderId: 'order-1',
    dishId: 'dish-1',
    dishNameSnapshot: 'Tomato Eggs',
    dishImageSnapshot: 'http://assets/dish.jpg',
    quantity: 2,
    unitPrice: 28,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z'),
    order: {
      id: 'order-1',
      householdId: 'household-1',
    },
    review: null,
    ...overrides,
  }
}

function createReview(overrides: Record<string, unknown> = {}) {
  return {
    id: 'review-1',
    householdId: 'household-1',
    orderId: 'order-1',
    orderItemId: 'item-1',
    dishId: 'dish-1',
    photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
    photoUrl: 'http://assets/photo.jpg',
    rating: DishReviewRating.like,
    note: 'Keep this one.',
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:30:00.000Z'),
    orderItem: createOrderItem(),
    ...overrides,
  }
}
