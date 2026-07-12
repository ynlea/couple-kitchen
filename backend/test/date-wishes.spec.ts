import { ConflictException } from '@nestjs/common'
import { DateWishStatus, JournalEventSourceType } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { DateWishesService } from '../src/date-wishes/date-wishes.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('DateWishesService', () => {
  it('rejects whitespace-only shared titles before writing', async () => {
    const service = createService({ dateWish: { aggregate: jest.fn().mockResolvedValue({ _max: { sortOrder: null } }), create: jest.fn() } }, {})
    await expect(service.create('user-1', { title: '   ', category: '约会' })).rejects.toThrow('Title and category are required.')
  })

  it('completes with household/version guard and projects in the same transaction', async () => {
    const wish = { id: 'wish-1', householdId: 'household-1', status: DateWishStatus.completed }
    const tx = { dateWish: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue(wish) } }
    const projector = { projectCompletedWish: jest.fn() }
    const service = createService({ $transaction: jest.fn().mockImplementation(callback => callback(tx)) }, projector)

    await service.complete('user-1', 'wish-1', 3)

    expect(tx.dateWish.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'wish-1', householdId: 'household-1', version: 3 }) }))
    expect(projector.projectCompletedWish).toHaveBeenCalledWith(tx, wish)
  })

  it('rejects stale completion before projecting an event', async () => {
    const tx = { dateWish: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } }
    const projector = { projectCompletedWish: jest.fn() }
    const service = createService({ $transaction: jest.fn().mockImplementation(callback => callback(tx)) }, projector)

    await expect(service.complete('user-1', 'wish-1', 2)).rejects.toBeInstanceOf(ConflictException)
    expect(projector.projectCompletedWish).not.toHaveBeenCalled()
  })

  it('reopening hides the projected wish event', async () => {
    const tx = { dateWish: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'wish-1' }) } }
    const projector = { hideSource: jest.fn() }
    const service = createService({ $transaction: jest.fn().mockImplementation(callback => callback(tx)) }, projector)

    await service.reopen('user-1', 'wish-1', 4)

    expect(projector.hideSource).toHaveBeenCalledWith(tx, 'household-1', JournalEventSourceType.wish, 'wish-1')
  })
})

function createService (prisma: object, projector: object) {
  return new DateWishesService(prisma as PrismaService, { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService, projector as JournalEventProjectionService)
}
