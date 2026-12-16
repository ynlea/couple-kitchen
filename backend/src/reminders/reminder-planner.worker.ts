import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { AnniversaryRecurrence, Prisma } from '@prisma/client'
import { Worker } from 'bullmq'
import { calendarDayDiff, zonedDateStartToUtc } from '../common/utils/timezone-date'
import { HealthCycleService } from '../health-cycle/health-cycle.service'
import { JournalEventProjectionService } from '../journal-events/journal-event-projection.service'
import { NotificationPreferencesService, NotificationPreferenceRuntimeSettings } from '../notifications/notification-preferences.service'
import { PrismaService } from '../prisma/prisma.service'
import { ToolboxMedicinesService } from '../toolbox/toolbox-medicines.service'
import {
  dayLevelFireAt,
  fireDateForOffset,
  isWithinHorizon,
  localToday,
  medicineFireAt,
  nextAnniversaryOccurrence
} from './reminder-domain'
import {
  PLANNER_EVERY_MS,
  PLANNER_HORIZON_MS,
  REMINDER_QUEUE
} from './reminder-job.types'
import { ReminderQueues } from './reminder-queues'
import { ReminderSchedulerService } from './reminder-scheduler.service'

type ReminderHousehold = Prisma.HouseholdGetPayload<{
  include: {
    members: true
    anniversaries: true
  }
}>

@Injectable()
export class ReminderPlannerWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderPlannerWorker.name)
  private worker: Worker | null = null

  constructor (
    private readonly queues: ReminderQueues,
    private readonly prisma: PrismaService,
    private readonly preferences: NotificationPreferencesService,
    private readonly healthCycle: HealthCycleService,
    private readonly medicines: ToolboxMedicinesService,
    private readonly projector: JournalEventProjectionService,
    private readonly scheduler: ReminderSchedulerService
  ) {}

  async onModuleInit () {
    if (!this.queues.isEnabled()) {
      this.logger.error('REDIS_URL missing; reminder-planner worker not started')
      return
    }

    const queue = this.queues.getPlannerQueue()
    await queue.upsertJobScheduler(
      'reminder-planner-hourly',
      { every: PLANNER_EVERY_MS },
      {
        name: 'plan',
        data: {},
        opts: {
          removeOnComplete: 50,
          removeOnFail: 100
        }
      }
    )

    this.worker = new Worker(
      REMINDER_QUEUE.planner,
      async () => this.plan(),
      {
        connection: this.queues.connectionOptions(),
        concurrency: 1
      }
    )
    this.worker.on('failed', (job, error) => {
      this.logger.warn(`Planner job failed ${job?.id}: ${error.message}`)
    })

    // Kick an immediate plan so the first 48h window exists without waiting an hour.
    void this.plan().catch(error => {
      this.logger.warn(`Initial planner run failed: ${error instanceof Error ? error.message : String(error)}`)
    })
  }

  async onModuleDestroy () {
    await this.worker?.close()
    this.worker = null
  }

  async plan (now = new Date()) {
    const households = await this.prisma.household.findMany({
      include: {
        members: true,
        anniversaries: { where: { archivedAt: null } }
      }
    })
    for (const household of households) {
      await this.planHousehold(household, now)
    }
  }

  async planHousehold (household: ReminderHousehold, now = new Date()) {
    const today = localToday(now, household.timezone)
    const memberPreferences = new Map<string, NotificationPreferenceRuntimeSettings>()
    for (const member of household.members) {
      memberPreferences.set(member.userId, await this.preferences.getRuntimeSettings(member.userId))
    }

    await this.planAnniversaries(household, today, now, memberPreferences)
    await this.planPeriodReminders(household, today, now, memberPreferences)
    await this.planMedicineReminders(household, now, memberPreferences)
  }

  private async planAnniversaries (
    household: ReminderHousehold,
    today: string,
    now: Date,
    preferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    for (const anniversary of household.anniversaries) {
      const eventKey = anniversary.eventDate.toISOString().slice(0, 10)
      const occurrence = nextAnniversaryOccurrence(eventKey, anniversary.recurrence as AnniversaryRecurrence, today)
      const offsetToday = calendarDayDiff(today, occurrence)
      if (offsetToday === 0) {
        await this.prisma.$transaction(tx =>
          this.projector.projectAnniversaryOccurrence(
            tx,
            anniversary,
            occurrence,
            zonedDateStartToUtc(occurrence, household.timezone)
          )
        )
      }

      for (const member of household.members) {
        const preference = preferences.get(member.userId)
        if (!preference?.enabled) continue
        for (const offset of preference.anniversaryOffsets) {
          const fireDate = fireDateForOffset(occurrence, offset)
          // Fire calendar day already passed in household TZ — do not re-open.
          if (calendarDayDiff(today, fireDate) < 0) continue
          const fireAt = dayLevelFireAt(fireDate, household.timezone)
          if (!isWithinHorizon(fireAt.getTime() < now.getTime() ? now : fireAt, now, PLANNER_HORIZON_MS)) continue
          await this.scheduler.scheduleAnniversaryFire({
            anniversaryId: anniversary.id,
            userId: member.userId,
            householdId: household.id,
            occurrenceDate: occurrence,
            offsetDays: offset,
            eventDate: eventKey,
            title: anniversary.title,
            category: anniversary.category
          }, fireAt, now)
        }
      }
    }
  }

  private async planPeriodReminders (
    household: ReminderHousehold,
    today: string,
    now: Date,
    preferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    const enabledMembers = household.members.filter(member => preferences.get(member.userId)?.enabled)
    if (enabledMembers.length === 0) return

    const forecast = await this.healthCycle.getForecastForHousehold(household.id)
    if (!forecast?.nextPeriodStart) return
    const nextPeriodStart = forecast.nextPeriodStart

    for (const member of enabledMembers) {
      const preference = preferences.get(member.userId)
      if (!preference?.enabled) continue
      for (const offset of preference.periodStartOffsets) {
        const fireDate = fireDateForOffset(nextPeriodStart, offset)
        if (calendarDayDiff(today, fireDate) < 0) continue
        const fireAt = dayLevelFireAt(fireDate, household.timezone)
        if (!isWithinHorizon(fireAt.getTime() < now.getTime() ? now : fireAt, now, PLANNER_HORIZON_MS)) continue
        await this.scheduler.scheduleHealthCycleFire({
          householdId: household.id,
          userId: member.userId,
          nextPeriodStart,
          offsetDays: offset
        }, fireAt, now)
      }
    }
  }

  private async planMedicineReminders (
    household: ReminderHousehold,
    now: Date,
    preferences: Map<string, NotificationPreferenceRuntimeSettings>
  ) {
    for (const member of household.members) {
      const preference = preferences.get(member.userId)
      if (!preference?.enabled) continue
      const calculator = await this.medicines.getCalculator(member.userId)
      for (const medicine of calculator.list) {
        const remainingDays = Math.ceil(Math.max(0, medicine.calculation.estimatedDaysRemaining))
        for (const threshold of preference.medicineRemainingDays) {
          const fireAt = medicineFireAt(remainingDays, threshold, now)
          if (!isWithinHorizon(fireAt, now, PLANNER_HORIZON_MS)) continue
          // Only materialize once remaining days have crossed or will soon cross the threshold.
          if (remainingDays > threshold && fireAt.getTime() - now.getTime() > PLANNER_HORIZON_MS) continue
          await this.scheduler.scheduleMedicineFire({
            medicineId: medicine.id,
            userId: member.userId,
            householdId: household.id,
            baselineDate: medicine.baselineDate.slice(0, 10),
            threshold,
            medicineName: medicine.name,
            remainingQuantity: Math.ceil(Math.max(0, medicine.calculation.estimatedRemainingQuantity)),
            purchaseQuantity: Math.max(medicine.calculation.boxesToBuy, 1),
            estimatedDaysRemaining: medicine.calculation.estimatedDaysRemaining
          }, fireAt, now)
        }
      }
    }
  }
}
