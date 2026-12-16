import { Injectable, Logger } from '@nestjs/common'
import { CoupleNote, CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import { JobsOptions } from 'bullmq'
import { zonedDateTimeToUtc } from '../common/utils/timezone-date'
import {
  anniversaryFireJobId,
  coupleNoteFireJobId,
  coupleNoteFireJobIdPrefix,
  delayFromFireAt,
  healthCycleFireJobId,
  healthCycleFireJobIdPrefix,
  medicineFireJobId,
  normalizeRemindTime
} from './reminder-ids'
import {
  AnniversaryFirePayload,
  CoupleNoteFirePayload,
  HealthCycleFirePayload,
  MedicineFirePayload,
  REMINDER_FIRE_JOB
} from './reminder-job.types'
import { resolveNoteAudience } from './reminder-domain'
import { ReminderQueues } from './reminder-queues'

@Injectable()
export class ReminderSchedulerService {
  private readonly logger = new Logger(ReminderSchedulerService.name)

  constructor (private readonly queues: ReminderQueues) {}

  async scheduleCoupleNoteReminder (
    note: Pick<CoupleNote, 'id' | 'householdId' | 'authorUserId' | 'visibility' | 'remindDate' | 'remindTime' | 'remindAudience' | 'reminderNotifiedAt' | 'deletedAt'>,
    timezone: string,
    memberUserIds: string[],
    now = new Date()
  ) {
    if (note.deletedAt || !note.remindDate || note.reminderNotifiedAt) {
      await this.cancelCoupleNoteReminders(note.id)
      return
    }

    const remindDate = note.remindDate.toISOString().slice(0, 10)
    const remindTime = normalizeRemindTime(note.remindTime)
    const audience = resolveNoteAudience(
      {
        authorUserId: note.authorUserId,
        visibility: note.visibility,
        remindAudience: note.remindAudience
      },
      memberUserIds
    )
    const fireAt = zonedDateTimeToUtc(remindDate, remindTime, timezone)

    // Cancel any previous schedule for this note (date/time/audience may have changed).
    await this.cancelCoupleNoteReminders(note.id)

    for (const userId of audience) {
      const jobId = coupleNoteFireJobId(note.id, remindDate, remindTime, userId)
      const payload: CoupleNoteFirePayload = {
        noteId: note.id,
        userId,
        householdId: note.householdId,
        remindDate,
        remindTime
      }
      await this.scheduleFire(REMINDER_FIRE_JOB.coupleNote, jobId, payload, fireAt, now)
    }
  }

  async cancelCoupleNoteReminders (noteId: string) {
    if (!this.queues.isEnabled()) {
      this.logger.warn(`Skip cancel couple-note reminders; REDIS_URL missing (noteId=${noteId})`)
      return
    }
    await this.removeFireJobsByPrefix(coupleNoteFireJobIdPrefix(noteId))
  }

  async cancelHealthCycleReminders (householdId: string) {
    if (!this.queues.isEnabled()) {
      this.logger.warn(`Skip cancel health-cycle reminders; REDIS_URL missing (householdId=${householdId})`)
      return
    }
    await this.removeFireJobsByPrefix(healthCycleFireJobIdPrefix(householdId))
  }

  private async removeFireJobsByPrefix (prefix: string) {
    const queue = this.queues.getFireQueue()
    const jobs = await queue.getJobs(['delayed', 'waiting', 'prioritized', 'paused', 'wait'])
    await Promise.all(
      jobs
        .filter(job => typeof job.id === 'string' && job.id.startsWith(prefix))
        .map(async job => {
          try {
            await job.remove()
          } catch (error) {
            this.logger.warn(`Failed to remove job ${job.id}: ${error instanceof Error ? error.message : String(error)}`)
          }
        })
    )
  }

  async scheduleAnniversaryFire (payload: AnniversaryFirePayload, fireAt: Date, now = new Date()) {
    const jobId = anniversaryFireJobId(payload.anniversaryId, payload.occurrenceDate, payload.offsetDays, payload.userId)
    await this.scheduleFire(REMINDER_FIRE_JOB.anniversary, jobId, payload, fireAt, now)
  }

  async scheduleHealthCycleFire (payload: HealthCycleFirePayload, fireAt: Date, now = new Date()) {
    const jobId = healthCycleFireJobId(payload.householdId, payload.nextPeriodStart, payload.offsetDays, payload.userId)
    await this.scheduleFire(REMINDER_FIRE_JOB.healthCycle, jobId, payload, fireAt, now)
  }

  async scheduleMedicineFire (payload: MedicineFirePayload, fireAt: Date, now = new Date()) {
    const jobId = medicineFireJobId(payload.medicineId, payload.baselineDate, payload.threshold, payload.userId)
    await this.scheduleFire(REMINDER_FIRE_JOB.medicine, jobId, payload, fireAt, now)
  }

  async scheduleFire (
    name: string,
    jobId: string,
    payload: object,
    fireAt: Date,
    now = new Date()
  ) {
    if (!this.queues.isEnabled()) {
      this.logger.warn(`Skip schedule fire job; REDIS_URL missing (jobId=${jobId})`)
      return
    }
    const queue = this.queues.getFireQueue()
    const delay = delayFromFireAt(fireAt, now)
    const opts: JobsOptions = {
      jobId,
      delay,
      removeOnComplete: 200,
      removeOnFail: 1000,
      attempts: 5,
      backoff: { type: 'exponential', delay: 5_000 }
    }

    const existing = await queue.getJob(jobId)
    if (existing) {
      const state = await existing.getState()
      // Completed/active jobs must not be re-opened by planner/reconcile.
      // Publish is already deduped, but hourly re-fire is wasteful and noisy.
      if (state === 'completed' || state === 'active') {
        return
      }
      // delayed / waiting / failed / paused: refresh delay + payload via replace.
      try {
        await existing.remove()
      } catch {
        // Job may already be gone or locked; fall through to add.
      }
    }

    try {
      await queue.add(name, payload, opts)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (message.includes('Job is already') || message.toLowerCase().includes('exists')) {
        this.logger.debug(`Fire job already present: ${jobId}`)
        return
      }
      this.logger.error(`Failed to schedule fire job ${jobId}: ${message}`)
      throw error
    }
  }

  resolveAudienceUserIds (
    note: {
      authorUserId: string
      visibility: CoupleNoteVisibility
      remindAudience: CoupleNoteRemindAudience | null
    },
    memberUserIds: string[]
  ) {
    return resolveNoteAudience(note, memberUserIds)
  }
}
