import { AnniversaryRecurrence } from '@prisma/client'
import { AnniversarySchedulerService } from '../src/anniversaries/anniversary-scheduler.service'
import { AnniversariesService } from '../src/anniversaries/anniversaries.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'
import { NotificationPreferencesService } from '../src/notifications/notification-preferences.service'
import { NotificationsService } from '../src/notifications/notifications.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ToolboxMedicinesService } from '../src/toolbox/toolbox-medicines.service'

describe('AnniversariesService validation', () => {
  it('rejects a whitespace-only title on partial update', async () => {
    const service = new AnniversariesService({ anniversary: { updateMany: jest.fn() } } as unknown as PrismaService, { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService)
    await expect(service.update('user-1', 'anniversary-1', { version: 1, title: '   ' })).rejects.toThrow('Title is required.')
  })
})

describe('AnniversarySchedulerService', () => {
  it('publishes a typed domain notification without handling WeChat delivery', async () => {
    const publish = jest.fn().mockResolvedValue(undefined)
    const service = new AnniversarySchedulerService(
      { household: { findMany: jest.fn().mockResolvedValue([householdFixture()]) } } as unknown as PrismaService,
      { publish } as unknown as NotificationsService,
      { projectAnniversaryOccurrence: jest.fn() } as unknown as JournalEventProjectionService,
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
      { getForecast: jest.fn().mockResolvedValue({ nextPeriodStart: null }) } as unknown as HealthCycleService,
      { getCalculator: jest.fn().mockResolvedValue({ list: [] }) } as unknown as ToolboxMedicinesService
    )

    await service.scan(new Date('2026-07-11T02:00:00.000Z'))

    expect(publish).toHaveBeenCalledWith({
      householdId: 'household-1',
      userId: 'user-1',
      kind: 'anniversary_reminder',
      sourceType: 'anniversary',
      sourceId: 'anniversary-1',
      dedupeKey: 'anniversary:anniversary-1:2026-07-12:1',
      payload: { title: '相识日', category: '我们', eventDate: '2020-07-12', occurrenceDate: '2026-07-12', offsetDays: 1 },
      scheduledAt: new Date('2026-07-11T02:00:00.000Z')
    })
  })
})

function householdFixture () {
  return {
    id: 'household-1', timezone: 'Asia/Shanghai',
    members: [{ userId: 'user-1', user: { wechatOpenid: 'openid-1' } }],
    anniversaries: [{ id: 'anniversary-1', householdId: 'household-1', title: '相识日', category: '我们', eventDate: new Date('2020-07-12T00:00:00.000Z'), recurrence: AnniversaryRecurrence.yearly, reminderOffsets: [1], reminderEnabled: true }]
  }
}
