import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { CoupleNoteRemindAudience, CoupleNoteVisibility, NotificationChannel } from '@prisma/client'
import { DelayedError, Job, Worker } from 'bullmq'
import { addCalendarDays } from '../common/utils/timezone-date'
import { HealthCycleService } from '../health-cycle/health-cycle.service'
import { NotificationPreferencesService } from '../notifications/notification-preferences.service'
import { NotificationsService } from '../notifications/notifications.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  getQuietHoursEndInstant,
  noteRelatedPerson,
  periodTip
} from './reminder-domain'
import {
  anniversaryDedupeKey,
  coupleNoteDedupeKey,
  healthCycleDedupeKey,
  medicineDedupeKey
} from './reminder-ids'
import {
  AnniversaryFirePayload,
  CoupleNoteFirePayload,
  HealthCycleFirePayload,
  MedicineFirePayload,
  REMINDER_FIRE_JOB,
  REMINDER_QUEUE
} from './reminder-job.types'
import { ReminderQueues } from './reminder-queues'

@Injectable()
export class ReminderFireWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderFireWorker.name)
  private worker: Worker | null = null

  constructor (
    private readonly queues: ReminderQueues,
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly preferences: NotificationPreferencesService,
    private readonly healthCycle: HealthCycleService
  ) {}

  onModuleInit () {
    if (!this.queues.isEnabled()) {
      this.logger.error('REDIS_URL missing; reminder-fire worker not started')
      return
    }
    this.worker = new Worker(
      REMINDER_QUEUE.fire,
      async job => this.handle(job),
      {
        connection: this.queues.connectionOptions(),
        concurrency: 10
      }
    )
    this.worker.on('failed', (job, error) => {
      this.logger.warn(`Fire job failed ${job?.id}: ${error.message}`)
    })
  }

  async onModuleDestroy () {
    await this.worker?.close()
    this.worker = null
  }

  async handle (job: Job) {
    switch (job.name) {
      case REMINDER_FIRE_JOB.coupleNote:
        return this.handleCoupleNote(job as Job<CoupleNoteFirePayload>)
      case REMINDER_FIRE_JOB.anniversary:
        return this.handleAnniversary(job as Job<AnniversaryFirePayload>)
      case REMINDER_FIRE_JOB.healthCycle:
        return this.handleHealthCycle(job as Job<HealthCycleFirePayload>)
      case REMINDER_FIRE_JOB.medicine:
        return this.handleMedicine(job as Job<MedicineFirePayload>)
      default:
        this.logger.warn(`Unknown fire job name: ${job.name}`)
    }
  }

  private async handleCoupleNote (job: Job<CoupleNoteFirePayload>) {
    const payload = job.data
    const note = await this.prisma.coupleNote.findFirst({
      where: { id: payload.noteId, householdId: payload.householdId, deletedAt: null }
    })
    if (!note || !note.remindDate || note.reminderNotifiedAt) return

    const remindDate = note.remindDate.toISOString().slice(0, 10)
    const currentTime = note.remindTime?.trim() || '09:00'
    // Stale job after reschedule: a newer job owns the current occurrence.
    if (remindDate !== payload.remindDate || currentTime !== payload.remindTime) return

    const household = await this.prisma.household.findUnique({
      where: { id: payload.householdId },
      include: { members: true }
    })
    if (!household) return

    const audience = this.audienceFor(note, household.members.map(member => member.userId))
    if (!audience.includes(payload.userId)) return

    const now = new Date()
    const pref = await this.preferences.getRuntimeSettings(payload.userId)
    if (!pref.enabled) {
      await this.maybeMarkNoteNotified(note.id, audience, payload, now)
      return
    }
    if (this.preferences.isInQuietHours(pref, now, household.timezone)) {
      const next = getQuietHoursEndInstant(pref, now, household.timezone)
      await job.moveToDelayed(next.getTime(), job.token)
      throw new DelayedError()
    }

    await this.notifications.publish({
      householdId: payload.householdId,
      userId: payload.userId,
      kind: 'couple_note_reminder',
      sourceType: 'couple_note',
      sourceId: note.id,
      dedupeKey: coupleNoteDedupeKey(note.id, payload.remindDate, payload.remindTime, payload.userId),
      payload: {
        title: note.title,
        remindAt: `${payload.remindDate} ${payload.remindTime}`,
        relatedPerson: noteRelatedPerson(note),
        tip: '该看一下这件小事了'
      },
      scheduledAt: now
    })

    await this.maybeMarkNoteNotified(note.id, audience, payload, now)
  }

  private async handleAnniversary (job: Job<AnniversaryFirePayload>) {
    const payload = job.data
    const anniversary = await this.prisma.anniversary.findFirst({
      where: { id: payload.anniversaryId, householdId: payload.householdId, archivedAt: null }
    })
    if (!anniversary) return

    const household = await this.prisma.household.findUnique({
      where: { id: payload.householdId },
      select: { timezone: true }
    })
    if (!household) return

    const now = new Date()
    const pref = await this.preferences.getRuntimeSettings(payload.userId)
    if (!pref.enabled) return
    if (!pref.anniversaryOffsets.includes(payload.offsetDays)) return
    if (this.preferences.isInQuietHours(pref, now, household.timezone)) {
      const next = getQuietHoursEndInstant(pref, now, household.timezone)
      await job.moveToDelayed(next.getTime(), job.token)
      throw new DelayedError()
    }

    await this.notifications.publish({
      householdId: payload.householdId,
      userId: payload.userId,
      kind: 'anniversary_reminder',
      sourceType: 'anniversary',
      sourceId: anniversary.id,
      dedupeKey: anniversaryDedupeKey(anniversary.id, payload.occurrenceDate, payload.offsetDays),
      payload: {
        title: payload.title || anniversary.title,
        category: payload.category || anniversary.category,
        eventDate: payload.eventDate,
        occurrenceDate: payload.occurrenceDate,
        offsetDays: payload.offsetDays
      },
      scheduledAt: now
    })
  }

  private async handleHealthCycle (job: Job<HealthCycleFirePayload>) {
    const payload = job.data
    const household = await this.prisma.household.findUnique({
      where: { id: payload.householdId },
      select: { timezone: true }
    })
    if (!household) return

    // 触发前重新核对最新预测，避免提前标记经期开始后仍推送队列里残留的旧预测提醒。
    const forecast = await this.healthCycle.getForecastForHousehold(payload.householdId)
    if (!forecast || forecast.nextPeriodStart !== payload.nextPeriodStart) return

    const now = new Date()
    const pref = await this.preferences.getRuntimeSettings(payload.userId)
    if (!pref.enabled) return
    if (!pref.periodStartOffsets.includes(payload.offsetDays)) return
    if (this.preferences.isInQuietHours(pref, now, household.timezone)) {
      const next = getQuietHoursEndInstant(pref, now, household.timezone)
      await job.moveToDelayed(next.getTime(), job.token)
      throw new DelayedError()
    }

    await this.notifications.publish({
      householdId: payload.householdId,
      userId: payload.userId,
      kind: 'health_cycle_reminder',
      sourceType: 'health_cycle',
      sourceId: payload.householdId,
      dedupeKey: healthCycleDedupeKey(payload.householdId, payload.nextPeriodStart, payload.offsetDays),
      payload: {
        expectedDate: payload.nextPeriodStart,
        daysUntil: payload.offsetDays,
        tip: periodTip(payload.offsetDays),
        lastMonthDate: this.previousMonthDate(payload.nextPeriodStart)
      },
      scheduledAt: now
    })
  }

  private async handleMedicine (job: Job<MedicineFirePayload>) {
    const payload = job.data
    const household = await this.prisma.household.findUnique({
      where: { id: payload.householdId },
      select: { timezone: true }
    })
    if (!household) return

    const now = new Date()
    const pref = await this.preferences.getRuntimeSettings(payload.userId)
    if (!pref.enabled) return
    if (!pref.medicineRemainingDays.includes(payload.threshold)) return
    if (this.preferences.isInQuietHours(pref, now, household.timezone)) {
      const next = getQuietHoursEndInstant(pref, now, household.timezone)
      await job.moveToDelayed(next.getTime(), job.token)
      throw new DelayedError()
    }

    await this.notifications.publish({
      householdId: payload.householdId,
      userId: payload.userId,
      kind: 'medicine_restock_reminder',
      sourceType: 'medicine',
      sourceId: payload.medicineId,
      dedupeKey: medicineDedupeKey(payload.medicineId, payload.baselineDate, payload.threshold),
      payload: {
        medicineName: payload.medicineName,
        remainingQuantity: payload.remainingQuantity,
        purchaseQuantity: payload.purchaseQuantity,
        tip: `预计还可服用 ${payload.estimatedDaysRemaining} 天，记得补药。`
      },
      scheduledAt: now
    })
  }

  private audienceFor (
    note: {
      authorUserId: string
      visibility: CoupleNoteVisibility
      remindAudience: CoupleNoteRemindAudience | null
    },
    memberUserIds: string[]
  ) {
    if (note.visibility === CoupleNoteVisibility.private || note.remindAudience !== CoupleNoteRemindAudience.both) {
      return [note.authorUserId]
    }
    return memberUserIds
  }

  private async maybeMarkNoteNotified (
    noteId: string,
    audience: string[],
    payload: CoupleNoteFirePayload,
    now: Date
  ) {
    // Mark closed when every intended recipient either received a delivery or has the switch off.
    const deliveries = await this.prisma.notificationDelivery.findMany({
      where: {
        householdId: payload.householdId,
        sourceType: 'couple_note',
        sourceId: noteId,
        channel: NotificationChannel.in_app,
        dedupeKey: {
          in: audience.map(userId => coupleNoteDedupeKey(noteId, payload.remindDate, payload.remindTime, userId))
        }
      },
      select: { userId: true, dedupeKey: true }
    })
    const delivered = new Set(deliveries.map(item => item.userId))

    let allDone = true
    for (const userId of audience) {
      if (delivered.has(userId)) continue
      const pref = await this.preferences.getRuntimeSettings(userId)
      if (pref.enabled) {
        allDone = false
        break
      }
    }
    if (!allDone) return

    await this.prisma.coupleNote.updateMany({
      where: { id: noteId, reminderNotifiedAt: null, deletedAt: null },
      data: { reminderNotifiedAt: now }
    })
  }

  private previousMonthDate (dateKey: string) {
    return addCalendarDays(dateKey, -28)
  }
}
