import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { BackgroundJob } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { clearInterval, setInterval } from 'node:timers'
import { BackgroundJobsService } from './background-jobs.service'

export type BackgroundJobHandler = (job: BackgroundJob) => Promise<void>

@Injectable()
export class BackgroundJobRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackgroundJobRunnerService.name)
  private readonly handlers = new Map<string, BackgroundJobHandler>()
  private readonly workerId = `worker-${randomUUID()}`
  private timer: ReturnType<typeof setInterval> | null = null
  private running = false

  constructor (private readonly jobs: BackgroundJobsService) {}

  register (kind: string, handler: BackgroundJobHandler) {
    if (this.handlers.has(kind)) throw new Error(`Background handler already registered: ${kind}`)
    this.handlers.set(kind, handler)
  }

  onModuleInit () {
    this.timer = setInterval(() => { void this.tick() }, 5_000)
    this.timer.unref()
    void this.tick()
  }

  onModuleDestroy () {
    if (this.timer) clearInterval(this.timer)
  }

  async tick () {
    if (this.running || this.handlers.size === 0) return
    this.running = true
    try {
      const job = await this.jobs.claimNext(this.workerId, [...this.handlers.keys()])
      if (!job) return
      const handler = this.handlers.get(job.kind)
      if (!handler) return
      try {
        await handler(job)
        await this.jobs.complete(job.id, this.workerId)
      } catch (error) {
        await this.jobs.fail(job.id, this.workerId, error)
        this.logger.warn(`Background job failed: ${job.kind}/${job.id}`)
      }
    } finally {
      this.running = false
    }
  }
}
