import {
  anniversaryDedupeKey,
  anniversaryFireJobId,
  coupleNoteDedupeKey,
  coupleNoteFireJobId,
  delayFromFireAt,
  healthCycleDedupeKey,
  healthCycleFireJobId,
  healthCycleFireJobIdPrefix,
  medicineDedupeKey,
  medicineFireJobId,
  normalizeRemindTime
} from '../src/reminders/reminder-ids'
import { ReminderSchedulerService } from '../src/reminders/reminder-scheduler.service'
import type { ReminderQueues } from '../src/reminders/reminder-queues'
import {
  fireDateForOffset,
  getQuietHoursEndInstant,
  isWithinHorizon,
  nextAnniversaryOccurrence,
  resolveNoteAudience
} from '../src/reminders/reminder-domain'
import { AnniversaryRecurrence, CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import { PLANNER_HORIZON_MS } from '../src/reminders/reminder-job.types'

describe('reminder id helpers', () => {
  it('builds stable job ids and dedupe keys', () => {
    expect(coupleNoteFireJobId('note-1', '2026-07-20', '14:30', 'user-1'))
      .toBe('fire__couple_note__note-1__2026-07-20__14-30__user-1')
    expect(coupleNoteDedupeKey('note-1', '2026-07-20', '14:30', 'user-1'))
      .toBe('couple-note:note-1:2026-07-20:14:30:user-1')
    expect(anniversaryFireJobId('a1', '2026-07-12', 1, 'user-1'))
      .toBe('fire__anniversary__a1__2026-07-12__1__user-1')
    expect(anniversaryDedupeKey('a1', '2026-07-12', 1))
      .toBe('anniversary:a1:2026-07-12:1')
    expect(healthCycleFireJobId('h1', '2026-07-12', 1, 'user-1'))
      .toBe('fire__health_cycle__h1__2026-07-12__1__user-1')
    expect(healthCycleFireJobIdPrefix('h1'))
      .toBe('fire__health_cycle__h1__')
    expect(healthCycleDedupeKey('h1', '2026-07-12', 1))
      .toBe('health-cycle:h1:2026-07-12:1')
    expect(medicineFireJobId('m1', '2026-07-01', 7, 'user-1'))
      .toBe('fire__medicine__m1__2026-07-01__7__user-1')
    expect(medicineDedupeKey('m1', '2026-07-01', 7))
      .toBe('medicine:m1:2026-07-01:7')
  })

  it('normalizes default remind time and clamps delay', () => {
    expect(normalizeRemindTime(null)).toBe('09:00')
    expect(normalizeRemindTime(' 10:15 ')).toBe('10:15')
    expect(delayFromFireAt(new Date('2026-07-13T00:00:00.000Z'), new Date('2026-07-14T00:00:00.000Z'))).toBe(0)
    expect(delayFromFireAt(new Date('2026-07-14T00:00:00.000Z'), new Date('2026-07-13T00:00:00.000Z'))).toBe(86_400_000)
  })
})

describe('reminder domain helpers', () => {
  it('resolves note audience for private/self/both', () => {
    expect(resolveNoteAudience({
      authorUserId: 'user-1',
      visibility: CoupleNoteVisibility.private,
      remindAudience: CoupleNoteRemindAudience.both
    }, ['user-1', 'user-2'])).toEqual(['user-1'])

    expect(resolveNoteAudience({
      authorUserId: 'user-1',
      visibility: CoupleNoteVisibility.shared,
      remindAudience: CoupleNoteRemindAudience.self
    }, ['user-1', 'user-2'])).toEqual(['user-1'])

    expect(resolveNoteAudience({
      authorUserId: 'user-1',
      visibility: CoupleNoteVisibility.shared,
      remindAudience: CoupleNoteRemindAudience.both
    }, ['user-1', 'user-2'])).toEqual(['user-1', 'user-2'])
  })

  it('computes next yearly occurrence and fire dates for offsets', () => {
    expect(nextAnniversaryOccurrence('2020-07-12', AnniversaryRecurrence.yearly, '2026-07-11'))
      .toBe('2026-07-12')
    expect(fireDateForOffset('2026-07-12', 1)).toBe('2026-07-11')
  })

  it('keeps planner horizon checks around 48 hours', () => {
    const now = new Date('2026-07-11T00:00:00.000Z')
    expect(isWithinHorizon(new Date(now.getTime() + PLANNER_HORIZON_MS), now, PLANNER_HORIZON_MS)).toBe(true)
    expect(isWithinHorizon(new Date(now.getTime() + PLANNER_HORIZON_MS + 1), now, PLANNER_HORIZON_MS)).toBe(false)
  })

  it('computes quiet-hours end instant for cross-midnight windows', () => {
    const end = getQuietHoursEndInstant(
      { quietHours: { start: '22:00', end: '08:00' } },
      new Date('2026-07-11T16:30:00.000Z'), // 2026-07-12 00:30 Asia/Shanghai
      'Asia/Shanghai'
    )
    // 08:00 Asia/Shanghai on 2026-07-12 = 00:00 UTC
    expect(end.toISOString()).toBe('2026-07-12T00:00:00.000Z')
  })
})

describe('ReminderSchedulerService health-cycle cancellation', () => {
  it('cancels only queued health-cycle jobs for the target household', async () => {
    const removeTarget = jest.fn().mockResolvedValue(undefined)
    const removeSiblingHousehold = jest.fn().mockResolvedValue(undefined)
    const removeOtherKind = jest.fn().mockResolvedValue(undefined)
    const getJobs = jest.fn().mockResolvedValue([
      { id: 'fire__health_cycle__h1__2026-12-16__1__user-1', remove: removeTarget },
      { id: 'fire__health_cycle__h10__2026-12-16__1__user-2', remove: removeSiblingHousehold },
      { id: 'fire__anniversary__a1__2026-12-16__1__user-1', remove: removeOtherKind }
    ])
    const service = new ReminderSchedulerService({
      isEnabled: () => true,
      getFireQueue: () => ({ getJobs })
    } as unknown as ReminderQueues)

    await service.cancelHealthCycleReminders('h1')

    expect(removeTarget).toHaveBeenCalledTimes(1)
    expect(removeSiblingHousehold).not.toHaveBeenCalled()
    expect(removeOtherKind).not.toHaveBeenCalled()
  })
})
