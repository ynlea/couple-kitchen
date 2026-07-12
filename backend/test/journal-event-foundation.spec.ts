import { BackgroundJobStatus, DishReviewRating, JournalEventKind, JournalEventSourceType, OrderStatus, Prisma } from '@prisma/client'
import { BackgroundJobsService } from '../src/background-jobs/background-jobs.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('Journal event projection', () => {
  const service = new JournalEventProjectionService()

  it('projects a completed order through the household/source unique key', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'event-1' })
    const tx = { journalEvent: { upsert } } as unknown as Prisma.TransactionClient
    const order = {
      id: 'order-1',
      householdId: 'household-1',
      createdByUserId: 'user-1',
      status: OrderStatus.done,
      mealLabel: '晚餐',
      note: null,
      totalPrice: new Prisma.Decimal(56),
      createdAt: new Date('2026-07-12T10:00:00.000Z'),
      updatedAt: new Date('2026-07-12T11:00:00.000Z'),
      items: [{
        id: 'item-1',
        orderId: 'order-1',
        dishId: 'dish-1',
        dishNameSnapshot: '番茄炒蛋',
        dishImageSnapshot: null,
        quantity: 2,
        unitPrice: new Prisma.Decimal(28),
        createdAt: new Date(),
        updatedAt: new Date()
      }]
    }

    await service.projectCompletedOrder(tx, order)

    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId_sourceType_sourceId: {
          householdId: 'household-1',
          sourceType: JournalEventSourceType.order,
          sourceId: 'order-1'
        }
      },
      create: expect.objectContaining({
        kind: JournalEventKind.order_completed,
        titleSnapshot: '完成了晚餐'
      })
    }))
  })

  it('keeps review occurredAt stable while updating its snapshot', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'event-2' })
    const tx = { journalEvent: { upsert } } as unknown as Prisma.TransactionClient
    const createdAt = new Date('2026-07-12T10:00:00.000Z')

    await service.projectReview(tx, {
      id: 'review-1',
      householdId: 'household-1',
      orderId: 'order-1',
      orderItemId: 'item-1',
      dishId: 'dish-1',
      photoUrl: null,
      rating: DishReviewRating.like,
      note: '很喜欢',
      createdAt,
      updatedAt: new Date('2026-07-12T12:00:00.000Z'),
      orderItem: {
        dishNameSnapshot: '番茄炒蛋',
        dishImageSnapshot: null,
        quantity: 1
      }
    })

    const input = upsert.mock.calls[0][0]
    expect(input.create.occurredAt).toEqual(createdAt)
    expect(input.update).not.toHaveProperty('occurredAt')
  })
})

describe('Background jobs', () => {
  it('enqueues by kind and dedupe key', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'job-1' })
    const service = new BackgroundJobsService({
      backgroundJob: { upsert }
    } as unknown as PrismaService)

    await service.enqueue({ kind: 'weekly', dedupeKey: 'home-1:2026-07-06' })

    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        kind_dedupeKey: {
          kind: 'weekly',
          dedupeKey: 'home-1:2026-07-06'
        }
      }
    }))
  })

  it('revives a terminal failed job only when explicitly requested', async () => {
    const update = jest.fn().mockResolvedValue({ id: 'job-1', status: BackgroundJobStatus.queued })
    const service = new BackgroundJobsService({
      backgroundJob: {
        upsert: jest.fn().mockResolvedValue({ id: 'job-1', status: BackgroundJobStatus.failed }),
        update
      }
    } as unknown as PrismaService)

    await service.enqueue({ kind: 'anniversary', dedupeKey: 'delivery-1', reviveFailed: true })

    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'job-1' },
      data: expect.objectContaining({ status: BackgroundJobStatus.queued, attempts: 0, lastError: null })
    }))
  })

  it('returns null when another worker wins the atomic claim', async () => {
    const tx = {
      backgroundJob: {
        fields: { maxAttempts: 'maxAttempts' },
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          attempts: 0,
          leaseExpiresAt: null
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUnique: jest.fn()
      }
    }
    const service = new BackgroundJobsService({
      $transaction: jest.fn().mockImplementation(callback => callback(tx))
    } as unknown as PrismaService)

    await expect(service.claimNext('worker-2', ['weekly'])).resolves.toBeNull()
    expect(tx.backgroundJob.findUnique).not.toHaveBeenCalled()
  })

  it('requeues a leased job with exponential backoff before max attempts', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 })
    const service = new BackgroundJobsService({
      backgroundJob: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          status: BackgroundJobStatus.processing,
          leaseOwner: 'worker-1',
          attempts: 2,
          maxAttempts: 5,
          availableAt: new Date()
        }),
        updateMany
      }
    } as unknown as PrismaService)

    await expect(service.fail('job-1', 'worker-1', new Error('temporary'))).resolves.toBe(true)
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: BackgroundJobStatus.queued,
        leaseOwner: null,
        lastError: 'temporary'
      })
    }))
  })
})
