import { CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { CoupleNotesService } from '../src/couple-notes/couple-notes.service'
import { PrismaService } from '../src/prisma/prisma.service'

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
  it('stores date-only reminders with default audience self and clears notify marker', async () => {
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
    const service = createService({
      coupleNote: { create },
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
    })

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
  })

  it('rejects private notes with both audience', async () => {
    const service = createService({
      coupleNote: { create: jest.fn() },
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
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
    const service = createService({
      coupleNote: {
        findFirst: jest.fn().mockResolvedValue(existing),
        update
      },
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
    })

    await service.update('user-1', 'note-1', { remindDate: null })
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        remindDate: null,
        remindTime: null,
        remindAudience: null,
        reminderNotifiedAt: null
      })
    }))

    await service.update('user-1', 'note-1', { remindDate: '2026-07-21', remindTime: '11:00' })
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        remindDate: new Date('2026-07-21T00:00:00.000Z'),
        remindTime: '11:00',
        reminderNotifiedAt: null
      })
    }))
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
    const service = createService({
      coupleNote: {
        findFirst: jest.fn().mockResolvedValue(existing),
        update
      },
      household: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Asia/Shanghai' }) }
    })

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
  })
})

function createService (prisma: object) {
  return new CoupleNotesService(
    prisma as PrismaService,
    {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' })
    } as unknown as CurrentSessionService
  )
}
