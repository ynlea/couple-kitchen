import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { AnniversaryRecurrence, CoupleNoteRemindAudience, CoupleNoteVisibility, Prisma } from '@prisma/client'
import { clearInterval, setInterval } from 'node:timers'
import { addCalendarDays, calendarDayDiff, getDateKeyYear, getLocalDateKey, yearlyOccurrenceKey, zonedDateStartToUtc, zonedDateTimeToUtc } from '../common/utils/timezone-date'
import { HealthCycleService } from '../health-cycle/health-cycle.service'
import { JournalEventProjectionService } from '../journal-events/journal-event-projection.service'
import { NotificationPreferencesService, NotificationPreferenceRuntimeSettings } from '../notifications/notification-preferences.service'
import { NotificationsService } from '../notifications/notifications.service'
import { PrismaService } from '../prisma/prisma.service'
import { ToolboxMedicinesService } from '../toolbox/toolbox-medicines.service'

const DEFAULT_NOTE_REMIND_TIME = '09:00'

type ReminderHousehold = Prisma.HouseholdGetPayload<{
  include: {
    members: true
    anniversaries: true
  }
}>

@Injectable()
export class AnniversarySchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null
  constructor (
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly projector: JournalEventProjectionService,
    private readonly preferences: NotificationPreferencesService,
    private readonly healthCycle: HealthCycleService,
    private readonly medicines: ToolboxMedicinesService
  ) {}
  onModuleInit () { this.timer = setInterval(() => { void this.scan() }, 60 * 60 * 1000); this.timer.unref(); void this.scan() }
  onModuleDestroy () { if (this.timer) clearInterval(this.timer) }

  async scan (now = new Date()) {
    const households = await this.prisma.household.findMany({ include: { members: true, anniversaries: { where: { archivedAt: null } } } })
    for (const household of households) {
      const today = getLocalDateKey(now, household.timezone)
      const activePreferences = await this.getActivePreferences(household, now)
      await this.scanAnniversaryReminders(household, today, now, activePreferences)
      await this.scanPeriodReminders(household, today, now, activePreferences)
      await this.scanMedicineReminders(household, now, activePreferences)
      await this.scanCoupleNoteReminders(household, now, activePreferences)
    }
  }

  private async getActivePreferences (
    household: ReminderHousehold,
    now: Date
  ) {
    const values = new Map<string, NotificationPreferenceRuntimeSettings>()
    for (const member of household.members) {
      const preference = await this.preferences.getRuntimeSettings(member.userId)
      if (!preference.enabled || this.preferences.isInQuietHours(preference, now, household.timezone)) {
        continue
      }
      values.set(member.userId, preference)
    }
    return values
  }

  private async scanAnniversaryReminders (
    household: ReminderHousehold,
    today: string,
    now: Date,
    activePreferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    for (const anniversary of household.anniversaries) {
      const eventKey = anniversary.eventDate.toISOString().slice(0, 10)
      const occurrence = this.nextOccurrence(eventKey, anniversary.recurrence, today)
      const offset = calendarDayDiff(today, occurrence)
      if (offset === 0) await this.prisma.$transaction(tx => this.projector.projectAnniversaryOccurrence(tx, anniversary, occurrence, zonedDateStartToUtc(occurrence, household.timezone)))
      for (const member of household.members) {
        const preference = activePreferences.get(member.userId)
        if (!preference?.anniversaryOffsets.includes(offset)) continue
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

  private async scanPeriodReminders (
    household: ReminderHousehold,
    today: string,
    now: Date,
    activePreferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    for (const member of household.members) {
      const preference = activePreferences.get(member.userId)
      if (!preference) continue
      const forecast = await this.healthCycle.getForecast(member.userId, {})
      if (!forecast.nextPeriodStart) continue
      const nextPeriodStart = forecast.nextPeriodStart
      const offset = calendarDayDiff(today, nextPeriodStart)
      if (!preference.periodStartOffsets.includes(offset)) continue
      await this.notifications.publish({
        householdId: household.id,
        userId: member.userId,
        kind: 'health_cycle_reminder',
        sourceType: 'health_cycle',
        sourceId: household.id,
        dedupeKey: `health-cycle:${household.id}:${nextPeriodStart}:${offset}`,
        payload: {
          expectedDate: nextPeriodStart,
          daysUntil: offset,
          tip: offset === 0 ? '今天可能是预计月经开始日，可以提前准备。' : `距离预计月经开始还有 ${offset} 天，可以提前准备。`,
          lastMonthDate: addCalendarDays(nextPeriodStart, -28)
        },
        scheduledAt: now
      })
    }
  }

  private async scanMedicineReminders (
    household: ReminderHousehold,
    now: Date,
    activePreferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    for (const member of household.members) {
      const preference = activePreferences.get(member.userId)
      if (!preference) continue
      const calculator = await this.medicines.getCalculator(member.userId)
      for (const medicine of calculator.list) {
        const remainingDays = Math.ceil(Math.max(0, medicine.calculation.estimatedDaysRemaining))
        for (const threshold of preference.medicineRemainingDays) {
          if (remainingDays > threshold) continue
          const baselineDate = medicine.baselineDate.slice(0, 10)
          await this.notifications.publish({
            householdId: household.id,
            userId: member.userId,
            kind: 'medicine_restock_reminder',
            sourceType: 'medicine',
            sourceId: medicine.id,
            dedupeKey: `medicine:${medicine.id}:${baselineDate}:${threshold}`,
            payload: {
              medicineName: medicine.name,
              remainingQuantity: Math.ceil(Math.max(0, medicine.calculation.estimatedRemainingQuantity)),
              purchaseQuantity: Math.max(medicine.calculation.boxesToBuy, 1),
              tip: `预计还可服用 ${medicine.calculation.estimatedDaysRemaining} 天，记得补药。`
            },
            scheduledAt: now
          })
        }
      }
    }
  }

  private async scanCoupleNoteReminders (
    household: ReminderHousehold,
    now: Date,
    activePreferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    if (activePreferences.size === 0) return

    const notes = await this.prisma.coupleNote.findMany({
      where: {
        householdId: household.id,
        deletedAt: null,
        remindDate: { not: null },
        reminderNotifiedAt: null
      },
      select: {
        id: true,
        title: true,
        authorUserId: true,
        visibility: true,
        remindDate: true,
        remindTime: true,
        remindAudience: true
      }
    })

    for (const note of notes) {
      if (!note.remindDate) continue
      const remindDate = note.remindDate.toISOString().slice(0, 10)
      const remindTime = note.remindTime ?? DEFAULT_NOTE_REMIND_TIME
      const effectiveAt = zonedDateTimeToUtc(remindDate, remindTime, household.timezone)
      if (now.getTime() < effectiveAt.getTime()) continue

      const audience = this.resolveNoteAudience(note, household)
      const eligible = audience.filter(userId => activePreferences.has(userId))
      // Quiet hours / disabled switch: wait for the next scan. Already-sent users stay safe via dedupe.
      if (eligible.length === 0) continue

      const relatedPerson = note.visibility === CoupleNoteVisibility.private || note.remindAudience !== CoupleNoteRemindAudience.both
        ? '自己'
        : '我们'
      for (const userId of eligible) {
        await this.notifications.publish({
          householdId: household.id,
          userId,
          kind: 'couple_note_reminder',
          sourceType: 'couple_note',
          sourceId: note.id,
          dedupeKey: `couple-note:${note.id}:${remindDate}:${remindTime}:${userId}`,
          payload: {
            title: note.title,
            remindAt: `${remindDate} ${remindTime}`,
            relatedPerson,
            tip: '该看一下这件小事了'
          },
          scheduledAt: now
        })
      }

      // Only freeze the instance once every intended recipient was eligible this hour.
      if (eligible.length === audience.length) {
        await this.markNoteNotified(note.id, now)
      }
    }
  }

  private resolveNoteAudience (
    note: {
      authorUserId: string
      visibility: CoupleNoteVisibility
      remindAudience: CoupleNoteRemindAudience | null
    },
    household: ReminderHousehold
  ) {
    if (note.visibility === CoupleNoteVisibility.private || note.remindAudience !== CoupleNoteRemindAudience.both) {
      return [note.authorUserId]
    }
    return household.members.map(member => member.userId)
  }

  private async markNoteNotified (noteId: string, now: Date) {
    await this.prisma.coupleNote.updateMany({
      where: { id: noteId, reminderNotifiedAt: null, deletedAt: null },
      data: { reminderNotifiedAt: now }
    })
  }

  private nextOccurrence (eventKey: string, recurrence: AnniversaryRecurrence, today: string) {
    if (recurrence === AnniversaryRecurrence.once) return eventKey
    const year = getDateKeyYear(today); const thisYear = yearlyOccurrenceKey(eventKey, year)
    return calendarDayDiff(today, thisYear) >= 0 ? thisYear : yearlyOccurrenceKey(eventKey, year + 1)
  }
}
