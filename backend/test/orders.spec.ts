import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { DishReviewRating, OrderStatus } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { OrdersService } from '../src/orders/orders.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('OrdersService', () => {
  it('creates an order for the current household with item snapshots', async () => {
    const tx = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'dish-1',
          name: 'Tomato Eggs',
          imageUrl: 'https://example.com/dish.jpg'
        })
      },
      order: {
        create: jest.fn().mockResolvedValue(createOrder({
          householdId: 'household-1',
          createdByUserId: 'user-1',
          totalPrice: 56,
          items: [
            createOrderItem({
              dishId: 'dish-1',
              dishNameSnapshot: 'Tomato Eggs',
              dishImageSnapshot: 'https://example.com/dish.jpg',
              quantity: 2,
              unitPrice: 28
            })
          ]
        }))
      }
    }
    const prisma = {
      $transaction: jest.fn().mockImplementation(async callback => callback(tx))
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    const result = await service.createOrder('user-1', {
      items: [
        {
          dishId: 'dish-1',
          name: 'Ignored Snapshot',
          imageUrl: 'https://example.com/ignored.jpg',
          quantity: 2
        }
      ]
    })

    expect(result.totalPrice).toBe(56)
    expect(result.items).toEqual([
      expect.objectContaining({
        dishId: 'dish-1',
        name: 'Tomato Eggs',
        imageUrl: 'https://example.com/dish.jpg',
        quantity: 2,
        unitPrice: 28
      })
    ])
    expect(tx.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        householdId: 'household-1',
        createdByUserId: 'user-1',
        totalPrice: 56
      })
    }))
    expect(tx.dish.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'dish-1',
        isActive: true,
        archivedAt: null,
        category: {
          householdId: 'household-1',
          archivedAt: null
        }
      }
    }))
  })

  it('rejects dishes that are not active in the current household menu', async () => {
    const tx = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    }
    const prisma = {
      $transaction: jest.fn().mockImplementation(async callback => callback(tx))
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    await expect(service.createOrder('user-1', {
      items: [
        {
          dishId: 'dish-2',
          quantity: 1
        }
      ]
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('lists only orders for the current household', async () => {
    const prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          createOrder({ id: 'order-1', householdId: 'household-1' })
        ])
      }
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    const result = await service.listOrders('user-1', { scope: 'active' })

    expect(result).toHaveLength(1)
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId: 'household-1',
        status: {
          notIn: [OrderStatus.done, OrderStatus.cancelled]
        }
      }
    }))
  })

  it('rejects access to orders outside the current household', async () => {
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    await expect(service.getOrder('user-1', 'order-2')).rejects.toBeInstanceOf(NotFoundException)
    expect(prisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'order-2',
        householdId: 'household-1'
      }
    }))
  })

  it('maps item reviews on order detail responses', async () => {
    const orderItem = createOrderItem({
      id: 'item-1',
      dishId: 'dish-1',
      dishNameSnapshot: 'Tomato Eggs',
      dishImageSnapshot: 'https://example.com/dish.jpg',
      quantity: 1,
      review: createDishReview()
    })
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue(createOrder({
          items: [orderItem]
        }))
      }
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    const result = await service.getOrder('user-1', 'order-1')

    expect(result.items[0].review).toEqual(expect.objectContaining({
      id: 'review-1',
      orderItemId: 'item-1',
      dishId: 'dish-1',
      dishName: 'Tomato Eggs',
      dishImageUrl: 'https://example.com/dish.jpg',
      photoUrl: 'https://example.com/review.jpg',
      rating: DishReviewRating.like
    }))
  })

  it('cancels an active order', async () => {
    const order = {
      findFirst: jest.fn().mockResolvedValue(createOrder({
        id: 'order-1',
        status: OrderStatus.pending
      })),
      update: jest.fn().mockResolvedValue(createOrder({
        id: 'order-1',
        status: OrderStatus.cancelled
      }))
    }
    const prisma = {
      order,
      $transaction: jest.fn().mockImplementation(async callback => callback({ order }))
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    const result = await service.cancelOrder('user-1', 'order-1')

    expect(result.status).toBe(OrderStatus.cancelled)
    expect(prisma.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        status: OrderStatus.cancelled
      }
    }))
  })

  it('does not cancel a terminal order', async () => {
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue(createOrder({
          status: OrderStatus.done
        }))
      }
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    await expect(service.cancelOrder('user-1', 'order-1')).rejects.toBeInstanceOf(ConflictException)
  })

  it('advances pending orders to cooking', async () => {
    const order = {
      findFirst: jest.fn().mockResolvedValue(createOrder({
        id: 'order-1',
        status: OrderStatus.pending
      })),
      update: jest.fn().mockResolvedValue(createOrder({
        id: 'order-1',
        status: OrderStatus.cooking
      }))
    }
    const prisma = {
      order,
      $transaction: jest.fn().mockImplementation(async callback => callback({ order }))
    } as unknown as PrismaService
    const service = new OrdersService(prisma, createSessionService(), createProjectionService())

    const result = await service.advanceOrder('user-1', 'order-1')

    expect(result.status).toBe(OrderStatus.cooking)
  })

  it('projects an event when an order reaches done', async () => {
    const completed = createOrder({ id: 'order-1', status: OrderStatus.done })
    const order = {
      findFirst: jest.fn().mockResolvedValue(createOrder({ id: 'order-1', status: OrderStatus.cooking })),
      update: jest.fn().mockResolvedValue(completed)
    }
    const prisma = { order, $transaction: jest.fn().mockImplementation(async callback => callback({ order })) } as unknown as PrismaService
    const projector = createProjectionService()
    const service = new OrdersService(prisma, createSessionService(), projector)

    await service.advanceOrder('user-1', 'order-1')

    expect(projector.projectCompletedOrder).toHaveBeenCalledWith(expect.objectContaining({ order }), completed)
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

function createProjectionService () {
  return { projectCompletedOrder: jest.fn().mockResolvedValue(undefined) } as unknown as JournalEventProjectionService
}

function createOrder (overrides: Record<string, unknown> = {}) {
  return {
    ...baseOrder(),
    ...overrides
  }
}

function baseOrder () {
  return {
    id: 'order-1',
    householdId: 'household-1',
    createdByUserId: 'user-1',
    status: OrderStatus.pending,
    mealLabel: 'Today',
    note: null,
    totalPrice: 28,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z'),
    items: [
      createOrderItem()
    ]
  }
}

function createOrderItem (overrides: Record<string, unknown> = {}) {
  return {
    ...baseOrderItem(),
    ...overrides
  }
}

function baseOrderItem () {
  return {
    id: 'item-1',
    orderId: 'order-1',
    dishId: 'dish-1',
    dishNameSnapshot: 'Tomato Eggs',
    dishImageSnapshot: null,
    quantity: 1,
    unitPrice: 28,
    review: null,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z')
  }
}

function createDishReview (overrides: Record<string, unknown> = {}) {
  return {
    id: 'review-1',
    householdId: 'household-1',
    orderId: 'order-1',
    orderItemId: 'item-1',
    dishId: 'dish-1',
    photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
    photoUrl: 'https://example.com/review.jpg',
    rating: DishReviewRating.like,
    note: 'Keep this one.',
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:30:00.000Z'),
    ...overrides
  }
}
