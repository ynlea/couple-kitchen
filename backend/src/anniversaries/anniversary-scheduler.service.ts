import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { AnniversaryRecurrence } from '@prisma/client'
import { clearInterval, setInterval } from 'node:timers'
import { calendarDayDiff, getDateKeyYear, getLocalDateKey, yearlyOccurrenceKey, zonedDateStartToUtc } from '../common/utils/timezone-date'
import { JournalEventProjectionService } from '../journal-events/journal-event-projection.service'
import { NotificationsService } from '../notifications/notifications.service'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AnniversarySchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null
  constructor (private readonly prisma: PrismaService, private readonly notifications: NotificationsService, private readonly projector: JournalEventProjectionService) {}
  onModuleInit () { this.timer = setInterval(() => { void this.scan() }, 60 * 60 * 1000); this.timer.unref(); void this.scan() }
  onModuleDestroy () { if (this.timer) clearInterval(this.timer) }

  async scan (now = new Date()) {
    const households = await this.prisma.household.findMany({ include: { members: { include: { user: true } }, anniversaries: { where: { archivedAt: null, reminderEnabled: true } } } })
    for (const household of households) {
      const today = getLocalDateKey(now, household.timezone)
      for (const anniversary of household.anniversaries) {
        const eventKey = anniversary.eventDate.toISOString().slice(0, 10)
        const occurrence = this.nextOccurrence(eventKey, anniversary.recurrence, today)
        const offset = calendarDayDiff(today, occurrence)
        if (!anniversary.reminderOffsets.includes(offset)) continue
        if (offset === 0) await this.prisma.$transaction(tx => this.projector.projectAnniversaryOccurrence(tx, anniversary, occurrence, zonedDateStartToUtc(occurrence, household.timezone)))
        for (const member of household.members) {
          await this.notifications.publish({
            householdId: household.id,
            userId: member.userId,
            kind: 'anniversary_reminder',
            sourceType: 'anniversary',
            sourceId: anniversary.id,
            dedupeKey: `anniversary:${anniversary.id}:${occurrence}:${offset}`,
            payload: { title: anniversary.title, category: anniversary.category, eventDate: eventKey, occurrenceDate: occurrence, offsetDays: offset },
            scheduledAt: now
          })
        }
      }
    }
  }

  private nextOccurrence (eventKey: string, recurrence: AnniversaryRecurrence, today: string) {
    if (recurrence === AnniversaryRecurrence.once) return eventKey
    const year = getDateKeyYear(today); const thisYear = yearlyOccurrenceKey(eventKey, year)
    return calendarDayDiff(today, thisYear) >= 0 ? thisYear : yearlyOccurrenceKey(eventKey, year + 1)
  }
}
