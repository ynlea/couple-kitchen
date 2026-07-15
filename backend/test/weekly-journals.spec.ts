import { JournalEventKind } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JournalEventsService } from '../src/journal-events/journal-events.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { WeeklyJournalsService } from '../src/weekly-journals/weekly-journals.service'

describe('WeeklyJournalsService', () => {
  it('returns a stable opaque cursor without exposing the extra probe row', async () => {
    const rows = ['2026-07-13', '2026-07-06', '2026-06-29'].map((date, index) => ({ id: `weekly-${index}`, weekStartDate: new Date(`${date}T00:00:00.000Z`) }))
    const service = createService({ weeklyJournal: { findMany: jest.fn().mockResolvedValue(rows) } })

    const page = await service.list('user-1', { limit: 2 })

    expect(page.items).toHaveLength(2)
    expect(page.hasMore).toBe(true)
    expect(page.nextCursor).toEqual(expect.any(String))
  })

  it('rejects a malformed history cursor before querying journals', async () => {
    const findMany = jest.fn()
    const service = createService({ weeklyJournal: { findMany } })

    await expect(service.list('user-1', { cursor: 'not-a-cursor' })).rejects.toThrow('Invalid weekly journal cursor.')
    expect(findMany).not.toHaveBeenCalled()
  })

  it('aggregates an exact Monday-to-Monday event window without health or private notes', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'event-1', kind: JournalEventKind.order_completed, titleSnapshot: '完成晚餐', summarySnapshot: null, occurredAt: new Date('2026-07-13T10:00:00.000Z'), supplements: [{ images: [{ id: 'image-1' }] }], reactions: [] }])
    const service = createService({
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
      journalEvent: { findMany }
    })

    const preview = await service.currentPreview('user-1')

    expect(preview.stats.orders).toBe(1)
    expect(preview.stats.photos).toBe(1)
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ householdId: 'household-1', hiddenAt: null }) }))
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('coupleNote')
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('healthCycleDailyLog')
  })

  it('freezes with upsert update empty so repeated runs keep the first snapshot', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'weekly-1' })
    const service = createService({
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
      journalEvent: { findMany: jest.fn().mockResolvedValue([]) },
      weeklyJournal: { upsert }
    })

    await service.freeze('household-1', '2026-07-06')

    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { householdId_weekStartDate: { householdId: 'household-1', weekStartDate: new Date('2026-07-06T00:00:00.000Z') } },
      update: {}
    }))
  })

  it('loads current week events through the shared journal event window reader', async () => {
    const listWindow = jest.fn().mockResolvedValue({
      items: [{ id: 'event-1' }],
      hasMore: false,
      nextCursor: null
    })
    const findMany = jest.fn().mockResolvedValue([])
    const service = createService(
      {
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) },
        journalEvent: { findMany }
      },
      { listWindow } as unknown as JournalEventsService
    )

    const result = await service.currentEvents('user-1', { limit: 30 })

    expect(result.status).toBe('current')
    expect(result.journalId).toBeNull()
    expect(result.events).toEqual([{ id: 'event-1' }])
    expect(listWindow).toHaveBeenCalledWith(
      'user-1',
      'household-1',
      expect.objectContaining({
        limit: 30,
        order: 'asc'
      })
    )
  })

  it('loads frozen week events for a household journal id', async () => {
    const listWindow = jest.fn().mockResolvedValue({
      items: [],
      hasMore: false,
      nextCursor: null
    })
    const service = createService(
      {
        weeklyJournal: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'weekly-1',
            weekStartDate: new Date('2026-07-06T00:00:00.000Z'),
            timezone: 'Asia/Shanghai',
            reflections: [{
              id: 'reflection-1',
              userId: 'user-1',
              mood: 'warm',
              note: '还不错',
              updatedAt: new Date('2026-07-08T00:00:00.000Z')
            }]
          })
        },
        journalEvent: { findMany: jest.fn().mockResolvedValue([]) }
      },
      { listWindow } as unknown as JournalEventsService
    )

    const result = await service.journalEvents('user-1', 'weekly-1')

    expect(result.status).toBe('frozen')
    expect(result.journalId).toBe('weekly-1')
    expect(result.reflections).toHaveLength(1)
    expect(listWindow).toHaveBeenCalledWith(
      'user-1',
      'household-1',
      expect.objectContaining({ order: 'asc' })
    )
  })
})

function createService (prisma: object, journalEventsService?: JournalEventsService) {
  return new WeeklyJournalsService(
    prisma as PrismaService,
    { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService,
    journalEventsService ?? ({ listWindow: jest.fn() } as unknown as JournalEventsService)
  )
}
