import { BadRequestException, NotFoundException } from '@nestjs/common'
import { DishReviewRating } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { DishReviewsService } from '../src/dish-reviews/dish-reviews.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('DishReviewsService', () => {
  it('rejects empty reviews', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(createOrderItem({
          review: null
        }))
      }
    } as unknown as PrismaService
    const service = new DishReviewsService(prisma, createSessionService(), createUploadsService())

    await expect(service.upsertReviewForOrderItem('user-1', 'item-1', {}))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects order items outside the current household', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new DishReviewsService(prisma, createSessionService(), createUploadsService())

    await expect(service.upsertReviewForOrderItem('user-1', 'item-2', {
      rating: DishReviewRating.like
    })).rejects.toBeInstanceOf(NotFoundException)

    expect(prisma.orderItem.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'item-2',
        order: {
          householdId: 'household-1'
        }
      }
    }))
  })

  it('rejects uploaded objects outside the current household', async () => {
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(createOrderItem({
          review: null
        }))
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService({
      findScopedObject: jest.fn().mockResolvedValue(null)
    })
    const service = new DishReviewsService(prisma, createSessionService(), uploadsService)

    await expect(service.upsertReviewForOrderItem('user-1', 'item-1', {
      photoObjectKey: 'households/other/photo.jpg'
    })).rejects.toBeInstanceOf(BadRequestException)

    expect(uploadsService.findScopedObject).toHaveBeenCalledWith(
      'household-1',
      'households/other/photo.jpg'
    )
  })

  it('upserts a household-scoped review for an order item', async () => {
    const orderItem = createOrderItem({
      review: null
    })
    const prisma = {
      orderItem: {
        findFirst: jest.fn().mockResolvedValue(orderItem)
      },
      dishReview: {
        upsert: jest.fn().mockResolvedValue(createReview({
          photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
          photoUrl: 'http://assets/photo.jpg',
          rating: DishReviewRating.like,
          note: 'Keep this one.',
          orderItem
        }))
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const service = new DishReviewsService(prisma, createSessionService(), uploadsService)

    const result = await service.upsertReviewForOrderItem('user-1', 'item-1', {
      photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
      rating: DishReviewRating.like,
      note: ' Keep this one. '
    })

    expect(result).toEqual(expect.objectContaining({
      orderItemId: 'item-1',
      dishId: 'dish-1',
      dishName: 'Tomato Eggs',
      photoUrl: 'http://assets/photo.jpg',
      rating: DishReviewRating.like,
      note: 'Keep this one.'
    }))
    expect(prisma.dishReview.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        householdId: 'household-1',
        orderId: 'order-1',
        orderItemId: 'item-1',
        dishId: 'dish-1',
        photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
        photoUrl: 'http://assets/photo.jpg',
        rating: DishReviewRating.like,
        note: 'Keep this one.'
      })
    }))
  })

  it('lists dish review history for the current household', async () => {
    const review = createReview()
    const prisma = {
      dishReview: {
        findMany: jest.fn().mockResolvedValue([review])
      }
    } as unknown as PrismaService
    const service = new DishReviewsService(prisma, createSessionService(), createUploadsService())

    const result = await service.listReviewsForDish('user-1', 'dish-1')

    expect(result).toHaveLength(1)
    expect(result[0]).toEqual(expect.objectContaining({
      id: 'review-1',
      dishId: 'dish-1',
      dishName: 'Tomato Eggs'
    }))
    expect(prisma.dishReview.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        dishId: 'dish-1'
      },
      orderBy: {
        updatedAt: 'desc'
      },
      include: {
        orderItem: true
      }
    })
  })
})

function createSessionService () {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner'
    })
  } as unknown as CurrentSessionService
}

function createUploadsService (overrides: Partial<UploadsService> = {}) {
  return {
    findScopedObject: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      bucket: 'couple-meal',
      objectKey: 'households/household-1/dish-reviews/photo.jpg'
    }),
    getPublicUrl: jest.fn().mockReturnValue('http://assets/photo.jpg'),
    ...overrides
  } as unknown as UploadsService
}

function createOrderItem (overrides: Record<string, unknown> = {}) {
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
      householdId: 'household-1'
    },
    review: null,
    ...overrides
  }
}

function createReview (overrides: Record<string, unknown> = {}) {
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
    ...overrides
  }
}
