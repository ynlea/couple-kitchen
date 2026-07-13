import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Worker } from 'bullmq'
import { zonedDateTimeToUtc } from '../common/utils/timezone-date'
import { PrismaService } from '../prisma/prisma.service'
import { resolveNoteAudience } from './reminder-domain'
import { coupleNoteFireJobId, normalizeRemindTime } from './reminder-ids'
import {
  RECONCILE_EVERY_MS,
  REMINDER_FIRE_JOB,
  REMINDER_QUEUE
} from './reminder-job.types'
import { ReminderQueues } from './reminder-queues'
import { ReminderSchedulerService } from './reminder-scheduler.service'
import { ReminderPlannerWorker } from './reminder-planner.worker'

@Injectable()
export class ReminderReconcileWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderReconcileWorker.name)
  private worker: Worker | null = null

  constructor (
    private readonly queues: ReminderQueues,
    private readonly prisma: PrismaService,
    private readonly scheduler: ReminderSchedulerService,
    private readonly planner: ReminderPlannerWorker
  ) {}

  async onModuleInit () {
    if (!this.queues.isEnabled()) {
      this.logger.error('REDIS_URL missing; reminder-reconcile worker not started')
      return
    }

    const queue = this.queues.getReconcileQueue()
    await queue.upsertJobScheduler(
      'reminder-reconcile-periodic',
      { every: RECONCILE_EVERY_MS },
      {
        name: 'reconcile',
        data: {},
        opts: {
          removeOnComplete: 50,
          removeOnFail: 100
        }
      }
    )

    this.worker = new Worker(
      REMINDER_QUEUE.reconcile,
      async () => this.reconcile(),
      {
        connection: this.queues.connectionOptions(),
        concurrency: 1
      }
    )
    this.worker.on('failed', (job, error) => {
      this.logger.warn(`Reconcile job failed ${job?.id}: ${error.message}`)
    })

    void this.reconcile().catch(error => {
      this.logger.warn(`Initial reconcile failed: ${error instanceof Error ? error.message : String(error)}`)
    })
  }

  async onModuleDestroy () {
    await this.worker?.close()
    this.worker = null
  }

  async reconcile (now = new Date()) {
    await this.reconcileCoupleNotes(now)
    // Day-level kinds: re-run planner materialization so missing delayed jobs are restored.
    await this.planner.plan(now)

    if (this.queues.isEnabled()) {
      try {
        const counts = await this.queues.getFireQueue().getJobCounts('delayed', 'waiting', 'failed', 'active')
        this.logger.log(`Reminder fire queue counts: ${JSON.stringify(counts)}`)
      } catch (error) {
        this.logger.warn(`Failed to read fire queue counts: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  private async reconcileCoupleNotes (now: Date) {
    const notes = await this.prisma.coupleNote.findMany({
      where: {
        deletedAt: null,
        remindDate: { not: null },
        reminderNotifiedAt: null
      },
      select: {
        id: true,
        householdId: true,
        authorUserId: true,
        visibility: true,
        remindDate: true,
        remindTime: true,
        remindAudience: true,
        reminderNotifiedAt: true,
        deletedAt: true
      }
    })

    if (notes.length === 0) return

    const householdIds = [...new Set(notes.map(note => note.householdId))]
    const households = await this.prisma.household.findMany({
      where: { id: { in: householdIds } },
      include: { members: true }
    })
    const householdById = new Map(households.map(item => [item.id, item]))

    for (const note of notes) {
      if (!note.remindDate) continue
      const household = householdById.get(note.householdId)
      if (!household) continue

      const remindDate = note.remindDate.toISOString().slice(0, 10)
      const remindTime = normalizeRemindTime(note.remindTime)
      const effectiveAt = zonedDateTimeToUtc(remindDate, remindTime, household.timezone)
      const memberUserIds = household.members.map(member => member.userId)
      const audience = resolveNoteAudience(note, memberUserIds)

      // Overdue notes get delay=0 fire jobs; future notes are re-scheduled with correct delay.
      const fireAt = effectiveAt.getTime() <= now.getTime() ? now : effectiveAt
      for (const userId of audience) {
        await this.scheduler.scheduleFire(
          REMINDER_FIRE_JOB.coupleNote,
          coupleNoteFireJobId(note.id, remindDate, remindTime, userId),
          {
            noteId: note.id,
            userId,
            householdId: note.householdId,
            remindDate,
            remindTime
          },
          fireAt,
          now
        )
      }
    }
  }
}
