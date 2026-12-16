import { AnniversaryRecurrence } from '@prisma/client'
import { AnniversariesService } from '../src/anniversaries/anniversaries.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { NotificationPreferencesService } from '../src/notifications/notification-preferences.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ReminderFireWorker } from '../src/reminders/reminder-fire.worker'
import { ReminderPlannerWorker } from '../src/reminders/reminder-planner.worker'
import { ReminderQueues } from '../src/reminders/reminder-queues'
import { ReminderSchedulerService } from '../src/reminders/reminder-scheduler.service'
import { ToolboxMedicinesService } from '../src/toolbox/toolbox-medicines.service'
import { NotificationsService } from '../src/notifications/notifications.service'

describe('AnniversariesService validation', () => {
  it('rejects a whitespace-only title on partial update', async () => {
    const service = new AnniversariesService({ anniversary: { updateMany: jest.fn() } } as unknown as PrismaService, { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService)
    await expect(service.update('user-1', 'anniversary-1', { version: 1, title: '   ' })).rejects.toThrow('Title is required.')
  })
})

describe('ReminderPlannerWorker', () => {
  it('materializes anniversary, period, and medicine fire jobs within the planning horizon', async () => {
    const scheduleAnniversaryFire = jest.fn().mockResolvedValue(undefined)
    const scheduleHealthCycleFire = jest.fn().mockResolvedValue(undefined)
    const scheduleMedicineFire = jest.fn().mockResolvedValue(undefined)
    const projectAnniversaryOccurrence = jest.fn().mockResolvedValue(undefined)

    const planner = new ReminderPlannerWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findMany: jest.fn().mockResolvedValue([householdFixture()]) },
        $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({}))
      } as unknown as PrismaService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [1],
          periodStartOffsets: [1],
          medicineRemainingDays: [7],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        })
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue({ nextPeriodStart: '2026-07-12' }) } as unknown as HealthCycleService,
      {
        getCalculator: jest.fn().mockResolvedValue({
          list: [{
            id: 'medicine-1',
            name: '维生素',
            baselineDate: '2026-07-01',
            calculation: { estimatedDaysRemaining: 6.2, estimatedRemainingQuantity: 6, boxesToBuy: 1 }
          }]
        })
      } as unknown as ToolboxMedicinesService,
      { projectAnniversaryOccurrence } as unknown as JournalEventProjectionService,
      {
        scheduleAnniversaryFire,
        scheduleHealthCycleFire,
        scheduleMedicineFire
      } as unknown as ReminderSchedulerService
    )

    await planner.plan(new Date('2026-07-11T02:00:00.000Z'))

    expect(scheduleAnniversaryFire).toHaveBeenCalledWith(
      expect.objectContaining({
        anniversaryId: 'anniversary-1',
        occurrenceDate: '2026-07-12',
        offsetDays: 1,
        userId: 'user-1'
      }),
      expect.any(Date),
      expect.any(Date)
    )
    expect(scheduleHealthCycleFire).toHaveBeenCalledWith(
      expect.objectContaining({
        householdId: 'household-1',
        nextPeriodStart: '2026-07-12',
        offsetDays: 1,
        userId: 'user-1'
      }),
      expect.any(Date),
      expect.any(Date)
    )
    expect(scheduleMedicineFire).toHaveBeenCalledWith(
      expect.objectContaining({
        medicineId: 'medicine-1',
        baselineDate: '2026-07-01',
        threshold: 7,
        userId: 'user-1'
      }),
      expect.any(Date),
      expect.any(Date)
    )
  })

  it('skips disabled members when materializing day-level jobs', async () => {
    const scheduleAnniversaryFire = jest.fn()
    const planner = new ReminderPlannerWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findMany: jest.fn().mockResolvedValue([householdFixture()]) },
        $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({}))
      } as unknown as PrismaService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: false,
          anniversaryOffsets: [1],
          periodStartOffsets: [1],
          medicineRemainingDays: [7],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        })
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue({ nextPeriodStart: '2026-07-12' }) } as unknown as HealthCycleService,
      { getCalculator: jest.fn().mockResolvedValue({ list: [] }) } as unknown as ToolboxMedicinesService,
      { projectAnniversaryOccurrence: jest.fn() } as unknown as JournalEventProjectionService,
      {
        scheduleAnniversaryFire,
        scheduleHealthCycleFire: jest.fn(),
        scheduleMedicineFire: jest.fn()
      } as unknown as ReminderSchedulerService
    )

    await planner.plan(new Date('2026-07-11T02:00:00.000Z'))
    expect(scheduleAnniversaryFire).not.toHaveBeenCalled()
  })

  it('skips period reminders when the household has no recorded periods', async () => {
    const scheduleHealthCycleFire = jest.fn()
    const planner = new ReminderPlannerWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findMany: jest.fn().mockResolvedValue([householdFixture()]) },
        $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn({}))
      } as unknown as PrismaService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [],
          periodStartOffsets: [1, 0],
          medicineRemainingDays: [],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        })
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue(null) } as unknown as HealthCycleService,
      { getCalculator: jest.fn().mockResolvedValue({ list: [] }) } as unknown as ToolboxMedicinesService,
      { projectAnniversaryOccurrence: jest.fn() } as unknown as JournalEventProjectionService,
      {
        scheduleAnniversaryFire: jest.fn(),
        scheduleHealthCycleFire,
        scheduleMedicineFire: jest.fn()
      } as unknown as ReminderSchedulerService
    )

    await planner.plan(new Date('2026-07-11T02:00:00.000Z'))
    expect(scheduleHealthCycleFire).not.toHaveBeenCalled()
  })
})

describe('ReminderFireWorker', () => {
  it('publishes anniversary reminders with stable dedupe keys', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        anniversary: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'anniversary-1',
            householdId: 'household-1',
            title: '相识日',
            category: '我们',
            archivedAt: null
          })
        },
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [1],
          periodStartOffsets: [],
          medicineRemainingDays: [],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(false)
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue(null) } as unknown as HealthCycleService
    )

    await worker.handle({
      name: 'anniversary',
      data: {
        anniversaryId: 'anniversary-1',
        userId: 'user-1',
        householdId: 'household-1',
        occurrenceDate: '2026-07-12',
        offsetDays: 1,
        eventDate: '2020-07-12',
        title: '相识日',
        category: '我们'
      },
      token: 'token',
      moveToDelayed: jest.fn()
    } as never)

    expect(publish).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'anniversary_reminder',
      dedupeKey: 'anniversary:anniversary-1:2026-07-12:1',
      payload: expect.objectContaining({ occurrenceDate: '2026-07-12', offsetDays: 1 })
    }))
  })

  it('delays fire while the recipient is in quiet hours', async () => {
    const publish = jest.fn()
    const moveToDelayed = jest.fn().mockResolvedValue(undefined)
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        anniversary: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'anniversary-1',
            householdId: 'household-1',
            title: '相识日',
            category: '我们',
            archivedAt: null
          })
        },
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [1],
          periodStartOffsets: [],
          medicineRemainingDays: [],
          quietHoursEnabled: true,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(true)
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue(null) } as unknown as HealthCycleService
    )

    await expect(worker.handle({
      name: 'anniversary',
      data: {
        anniversaryId: 'anniversary-1',
        userId: 'user-1',
        householdId: 'household-1',
        occurrenceDate: '2026-07-12',
        offsetDays: 1,
        eventDate: '2020-07-12',
        title: '相识日',
        category: '我们'
      },
      token: 'token',
      moveToDelayed
    } as never)).rejects.toThrow()

    expect(moveToDelayed).toHaveBeenCalled()
    expect(publish).not.toHaveBeenCalled()
  })

  it('publishes couple note reminders and marks notified for self audience', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const updateMany = jest.fn().mockResolvedValue({ count: 1 })
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        coupleNote: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'note-1',
            householdId: 'household-1',
            title: '买咖啡豆',
            authorUserId: 'user-1',
            visibility: 'shared',
            remindDate: new Date('2026-07-11T00:00:00.000Z'),
            remindTime: null,
            remindAudience: 'self',
            deletedAt: null
          }),
          updateMany
        },
        household: {
          findUnique: jest.fn().mockResolvedValue({
            timezone: 'Asia/Shanghai',
            members: [{ userId: 'user-1' }]
          })
        },
        notificationDelivery: {
          findMany: jest.fn().mockResolvedValue([{ userId: 'user-1', dedupeKey: 'couple-note:note-1:2026-07-11:09:00:user-1' }])
        }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [],
          periodStartOffsets: [],
          medicineRemainingDays: [],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(false)
      } as unknown as NotificationPreferencesService,
      { getForecastForHousehold: jest.fn().mockResolvedValue(null) } as unknown as HealthCycleService
    )

    await worker.handle({
      name: 'couple_note',
      data: {
        noteId: 'note-1',
        userId: 'user-1',
        householdId: 'household-1',
        remindDate: '2026-07-11',
        remindTime: '09:00'
      },
      token: 'token',
      moveToDelayed: jest.fn()
    } as never)

    expect(publish).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'couple_note_reminder',
      sourceType: 'couple_note',
      sourceId: 'note-1',
      dedupeKey: 'couple-note:note-1:2026-07-11:09:00:user-1',
      payload: { title: '买咖啡豆', remindAt: '2026-07-11 09:00', relatedPerson: '自己', tip: '该看一下这件小事了' }
    }))
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'note-1', reminderNotifiedAt: null, deletedAt: null }
    }))
  })

  it('publishes health-cycle reminder when the latest forecast still matches the scheduled date', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [],
          periodStartOffsets: [1, 0],
          medicineRemainingDays: [],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(false)
      } as unknown as NotificationPreferencesService,
      {
        getForecastForHousehold: jest.fn().mockResolvedValue({ nextPeriodStart: '2026-12-16' })
      } as unknown as HealthCycleService
    )

    await worker.handle({
      name: 'health_cycle',
      data: {
        householdId: 'household-1',
        userId: 'user-1',
        nextPeriodStart: '2026-12-16',
        offsetDays: 1
      },
      token: 'token',
      moveToDelayed: jest.fn()
    } as never)

    expect(publish).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'health_cycle_reminder',
      dedupeKey: 'health-cycle:household-1:2026-12-16:1',
      payload: expect.objectContaining({
        expectedDate: '2026-12-16',
        daysUntil: 1
      })
    }))
  })

  it('skips stale health-cycle reminders after the user records an early period start', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const moveToDelayed = jest.fn().mockResolvedValue(undefined)
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [],
          periodStartOffsets: [5, 1, 0],
          medicineRemainingDays: [],
          quietHoursEnabled: true,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(true)
      } as unknown as NotificationPreferencesService,
      {
        getForecastForHousehold: jest.fn().mockResolvedValue({ nextPeriodStart: '2027-01-11' })
      } as unknown as HealthCycleService
    )

    await worker.handle({
      name: 'health_cycle',
      data: {
        householdId: 'household-1',
        userId: 'user-1',
        nextPeriodStart: '2026-12-16',
        offsetDays: 0
      },
      token: 'token',
      moveToDelayed
    } as never)

    expect(publish).not.toHaveBeenCalled()
    expect(moveToDelayed).not.toHaveBeenCalled()
  })

  it('skips stale health-cycle reminders when no observed period remains', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const worker = new ReminderFireWorker(
      { isEnabled: () => false } as unknown as ReminderQueues,
      {
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
      } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      {
        getRuntimeSettings: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          anniversaryOffsets: [],
          periodStartOffsets: [1, 0],
          medicineRemainingDays: [],
          quietHoursEnabled: false,
          quietHours: { start: '22:00', end: '08:00' }
        }),
        isInQuietHours: jest.fn().mockReturnValue(false)
      } as unknown as NotificationPreferencesService,
      {
        getForecastForHousehold: jest.fn().mockResolvedValue(null)
      } as unknown as HealthCycleService
    )

    await worker.handle({
      name: 'health_cycle',
      data: {
        householdId: 'household-1',
        userId: 'user-1',
        nextPeriodStart: '2026-12-16',
        offsetDays: 1
      },
      token: 'token',
      moveToDelayed: jest.fn()
    } as never)

    expect(publish).not.toHaveBeenCalled()
  })
})

function householdFixture () {
  return {
    id: 'household-1',
    timezone: 'Asia/Shanghai',
    members: [{ userId: 'user-1', user: { wechatOpenid: 'openid-1' } }],
    anniversaries: [{
      id: 'anniversary-1',
      householdId: 'household-1',
      title: '相识日',
      category: '我们',
      eventDate: new Date('2020-07-12T00:00:00.000Z'),
      recurrence: AnniversaryRecurrence.yearly,
      reminderOffsets: [1],
      reminderEnabled: true
    }]
  }
}
