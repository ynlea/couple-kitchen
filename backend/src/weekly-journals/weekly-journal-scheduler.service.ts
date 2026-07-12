import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { BackgroundJob } from '@prisma/client'
import { clearInterval, setInterval } from 'node:timers'
import { BackgroundJobRunnerService } from '../background-jobs/background-job-runner.service'
import { BackgroundJobsService } from '../background-jobs/background-jobs.service'
import { addCalendarDays, getWeekStartKey } from '../common/utils/timezone-date'
import { PrismaService } from '../prisma/prisma.service'
import { WeeklyJournalsService } from './weekly-journals.service'

const JOB_KIND = 'weekly_journal_freeze'

@Injectable()
export class WeeklyJournalSchedulerService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null

  constructor (
    private readonly prisma: PrismaService,
    private readonly jobs: BackgroundJobsService,
    private readonly runner: BackgroundJobRunnerService,
    private readonly weeklyJournals: WeeklyJournalsService
  ) {}

  onModuleInit () {
    this.runner.register(JOB_KIND, job => this.handle(job))
    this.timer = setInterval(() => { void this.scan() }, 60 * 60 * 1000)
    this.timer.unref()
    void this.scan()
  }

  onModuleDestroy () { if (this.timer) clearInterval(this.timer) }

  async scan (now = new Date()) {
    const households = await this.prisma.household.findMany({ select: { id: true, timezone: true } })
    for (const household of households) {
      const currentWeek = getWeekStartKey(now, household.timezone)
      const previousWeek = addCalendarDays(currentWeek, -7)
      await this.jobs.enqueue({
        kind: JOB_KIND,
        dedupeKey: `${household.id}:${previousWeek}`,
        householdId: household.id,
        payload: { householdId: household.id, weekStart: previousWeek }
      })
    }
  }

  private async handle (job: BackgroundJob) {
    const payload = job.payload as { householdId?: unknown; weekStart?: unknown }
    if (typeof payload.householdId !== 'string' || typeof payload.weekStart !== 'string') {
      throw new Error('Invalid weekly journal job payload.')
    }
    await this.weeklyJournals.freeze(payload.householdId, payload.weekStart)
  }
}
