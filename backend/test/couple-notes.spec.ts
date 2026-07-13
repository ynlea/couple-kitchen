import { CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { CoupleNotesService } from '../src/couple-notes/couple-notes.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ReminderSchedulerService } from '../src/reminders/reminder-scheduler.service'

describe('CoupleNotesService visibility', () => {
  it('combines household scope with shared or current-author visibility in list and search', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const service = createService({ coupleNote: { findMany }, household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) } })

    await service.list('user-1', { search: 'coffee' })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        householdId: 'household-1',
        deletedAt: null,
        AND: expect.arrayContaining([
          {
            OR: [
              { visibility: CoupleNoteVisibility.shared },
              { visibility: CoupleNoteVisibility.private, authorUserId: 'user-1' }
            ]
          }
        ])
      })
    }))
  })

  it('does not query a detail by bare ID', async () => {
    const findFirst = jest.fn().mockResolvedValue(null)
    const service = createService({ coupleNote: { findFirst }, household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) } })

    await expect(service.get('user-1', 'private-note')).rejects.toThrow('Couple note not found.')
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'private-note',
        householdId: 'household-1',
        AND: expect.any(Array)
      })
    }))
  })

  it('limits update to the current author and household', async () => {
    const findFirst = jest.fn().mockResolvedValue(null)
    const service = createService({ coupleNote: { findFirst }, household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) } })

    await expect(service.update('user-1', 'note-2', { title: 'changed' })).rejects.toThrow('Couple note not found.')
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'note-2',
        householdId: 'household-1',
        authorUserId: 'user-1',
        deletedAt: null
      }
    }))
  })
})

describe('CoupleNotesService reminders', () => {
  it('stores date-only reminders with default audience self and schedules fire jobs', async () => {
    const create = jest.fn().mockImplementation(async ({ data }) => ({
      id: 'note-1',
      householdId: 'household-1',
      authorUserId: 'user-1',
      title: data.title,
      content: data.content,
      category: data.category,
      visibility: data.visibility,
      pinned: data.pinned,
      remindDate: data.remindDate,
      remindTime: data.remindTime,
      remindAudience: data.remindAudience,
      reminderNotifiedAt: data.reminderNotifiedAt,
      deletedAt: null,
      createdAt: new Date('2026-07-13T00:00:00.000Z'),
      updatedAt: new Date('2026-07-13T00:00:00.000Z')
    }))
    const scheduleCoupleNoteReminder = jest.fn().mockResolvedValue(undefined)
    const service = createService(
      {
        coupleNote: { create },
        household: {
          findUnique: jest.fn().mockResolvedValue({
            timezone: 'Asia/Shanghai',
            members: [{ userId: 'user-1' }, { userId: 'user-2' }]
          })
        }
      },
      { scheduleCoupleNoteReminder, cancelCoupleNoteReminders: jest.fn() }
    )

    const note = await service.create('user-1', {
      title: '买咖啡豆',
      content: '中烘',
      category: 'food',
      visibility: CoupleNoteVisibility.shared,
      remindDate: '2026-07-20'
    })

    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        remindDate: new Date('2026-07-20T00:00:00.000Z'),
        remindTime: null,
        remindAudience: CoupleNoteRemindAudience.self,
        reminderNotifiedAt: null
      })
    }))
    expect(note).toEqual(expect.objectContaining({
      remindDate: '2026-07-20',
      remindTime: null,
      remindAudience: CoupleNoteRemindAudience.self,
      hasReminder: true
    }))
    expect(scheduleCoupleNoteReminder).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'note-1', remindDate: new Date('2026-07-20T00:00:00.000Z') }),
      'Asia/Shanghai',
      ['user-1', 'user-2']
    )
  })

  it('rejects private notes with both audience', async () => {
    const service = createService({
      coupleNote: { create: jest.fn() },
      household: {
        findUnique: jest.fn().mockResolvedValue({
          timezone: 'Asia/Shanghai',
          members: [{ userId: 'user-1' }]
        })
      }
    })

    await expect(service.create('user-1', {
      title: '惊喜',
      content: '保密',
      category: 'gift',
      visibility: CoupleNoteVisibility.private,
      remindDate: '2026-07-20',
      remindAudience: CoupleNoteRemindAudience.both
    })).rejects.toThrow('Private notes can only remind the author.')
  })

  it('clears reminder fields when remindDate is null and resets notified marker on reschedule', async () => {
    const existing = {
      id: 'note-1',
      householdId: 'household-1',
      authorUserId: 'user-1',
      title: '买咖啡豆',
      content: '中烘',
      category: 'food',
      visibility: CoupleNoteVisibility.shared,
      pinned: false,
      remindDate: new Date('2026-07-20T00:00:00.000Z'),
      remindTime: '10:30',
      remindAudience: CoupleNoteRemindAudience.both,
      reminderNotifiedAt: new Date('2026-07-20T02:30:00.000Z'),
      deletedAt: null,
      createdAt: new Date('2026-07-13T00:00:00.000Z'),
      updatedAt: new Date('2026-07-13T00:00:00.000Z')
    }
    const update = jest.fn().mockImplementation(async ({ data }) => ({ ...existing, ...data, reminderNotifiedAt: data.reminderNotifiedAt ?? existing.reminderNotifiedAt }))
    const scheduleCoupleNoteReminder = jest.fn().mockResolvedValue(undefined)
    const cancelCoupleNoteReminders = jest.fn().mockResolvedValue(undefined)
    const service = createService(
      {
        coupleNote: {
          findFirst: jest.fn().mockResolvedValue(existing),
          update
        },
        household: {
          findUnique: jest.fn().mockResolvedValue({
            timezone: 'Asia/Shanghai',
            members: [{ userId: 'user-1' }, { userId: 'user-2' }]
          })
        }
      },
      { scheduleCoupleNoteReminder, cancelCoupleNoteReminders }
    )

    await service.update('user-1', 'note-1', { remindDate: null })
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        remindDate: null,
        remindTime: null,
        remindAudience: null,
        reminderNotifiedAt: null
      })
    }))
    expect(cancelCoupleNoteReminders).toHaveBeenCalledWith('note-1')

    await service.update('user-1', 'note-1', { remindDate: '2026-07-21', remindTime: '11:00' })
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        remindDate: new Date('2026-07-21T00:00:00.000Z'),
        remindTime: '11:00',
        reminderNotifiedAt: null
      })
    }))
    expect(scheduleCoupleNoteReminder).toHaveBeenCalled()
  })

  it('cancels jobs when a note is removed', async () => {
    const cancelCoupleNoteReminders = jest.fn().mockResolvedValue(undefined)
    const service = createService(
      {
        coupleNote: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai', members: [] }) }
      },
      { scheduleCoupleNoteReminder: jest.fn(), cancelCoupleNoteReminders }
    )

    await service.remove('user-1', 'note-1')
    expect(cancelCoupleNoteReminders).toHaveBeenCalledWith('note-1')
  })

  it('coerces audience to self when visibility becomes private without rejecting', async () => {
    const existing = {
      id: 'note-1',
      householdId: 'household-1',
      authorUserId: 'user-1',
      title: '惊喜',
      content: '保密',
      category: 'gift',
      visibility: CoupleNoteVisibility.shared,
      pinned: false,
      remindDate: new Date('2026-07-20T00:00:00.000Z'),
      remindTime: '10:30',
      remindAudience: CoupleNoteRemindAudience.both,
      reminderNotifiedAt: null,
      deletedAt: null,
      createdAt: new Date('2026-07-13T00:00:00.000Z'),
      updatedAt: new Date('2026-07-13T00:00:00.000Z')
    }
    const update = jest.fn().mockImplementation(async ({ data }) => ({ ...existing, ...data }))
    const scheduleCoupleNoteReminder = jest.fn().mockResolvedValue(undefined)
    const service = createService(
      {
        coupleNote: {
          findFirst: jest.fn().mockResolvedValue(existing),
          update
        },
        household: {
          findUnique: jest.fn().mockResolvedValue({
            timezone: 'Asia/Shanghai',
            members: [{ userId: 'user-1' }, { userId: 'user-2' }]
          })
        }
      },
      { scheduleCoupleNoteReminder, cancelCoupleNoteReminders: jest.fn() }
    )

    const note = await service.update('user-1', 'note-1', { visibility: CoupleNoteVisibility.private })
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        visibility: CoupleNoteVisibility.private,
        remindAudience: CoupleNoteRemindAudience.self
      })
    }))
    expect(note).toEqual(expect.objectContaining({
      remindAudience: CoupleNoteRemindAudience.self,
      hasReminder: true
    }))
    expect(note).not.toHaveProperty('reminderNotifiedAt')
    expect(note).not.toHaveProperty('deletedAt')
    expect(scheduleCoupleNoteReminder).toHaveBeenCalled()
  })
})

describe('ReminderSchedulerService helpers', () => {
  it('builds stable couple-note job ids and non-negative delay', async () => {
    const add = jest.fn().mockResolvedValue({})
    const getJob = jest.fn().mockResolvedValue(null)
    const getJobs = jest.fn().mockResolvedValue([])
    const service = new ReminderSchedulerService({
      isEnabled: () => true,
      getFireQueue: () => ({ add, getJob, getJobs })
    } as unknown as import('../src/reminders/reminder-queues').ReminderQueues)

    await service.scheduleCoupleNoteReminder(
      {
        id: 'note-1',
        householdId: 'household-1',
        authorUserId: 'user-1',
        visibility: CoupleNoteVisibility.shared,
        remindDate: new Date('2026-07-20T00:00:00.000Z'),
        remindTime: '14:30',
        remindAudience: CoupleNoteRemindAudience.both,
        reminderNotifiedAt: null,
        deletedAt: null
      },
      'Asia/Shanghai',
      ['user-1', 'user-2'],
      new Date('2026-07-13T00:00:00.000Z')
    )

    expect(add).toHaveBeenCalledTimes(2)
    expect(add).toHaveBeenCalledWith(
      'couple_note',
      expect.objectContaining({ noteId: 'note-1', userId: 'user-1', remindDate: '2026-07-20', remindTime: '14:30' }),
      expect.objectContaining({
        jobId: 'fire__couple_note__note-1__2026-07-20__14-30__user-1',
        delay: expect.any(Number)
      })
    )
    const firstDelay = add.mock.calls[0][2].delay as number
    expect(firstDelay).toBeGreaterThan(0)
  })
})

function createService (
  prisma: object,
  reminders: Partial<ReminderSchedulerService> = {}
) {
  return new CoupleNotesService(
    prisma as PrismaService,
    {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' })
    } as unknown as CurrentSessionService,
    {
      scheduleCoupleNoteReminder: jest.fn().mockResolvedValue(undefined),
      cancelCoupleNoteReminders: jest.fn().mockResolvedValue(undefined),
      ...reminders
    } as unknown as ReminderSchedulerService
  )
}
