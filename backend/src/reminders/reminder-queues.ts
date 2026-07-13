import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { Queue, type ConnectionOptions } from 'bullmq'
import { createRedisConnectionOptions, getRedisUrl } from './redis.connection'
import { REMINDER_QUEUE } from './reminder-job.types'

const defaultJobOptions = {
  removeOnComplete: 200,
  removeOnFail: 1000,
  attempts: 5,
  backoff: {
    type: 'exponential' as const,
    delay: 5_000
  }
}

@Injectable()
export class ReminderQueues implements OnModuleDestroy {
  private readonly logger = new Logger(ReminderQueues.name)
  private connection: ConnectionOptions | null = null
  private fireQueue: Queue | null = null
  private plannerQueue: Queue | null = null
  private reconcileQueue: Queue | null = null

  isEnabled () {
    return Boolean(getRedisUrl())
  }

  getFireQueue () {
    return this.ensure().fireQueue
  }

  getPlannerQueue () {
    return this.ensure().plannerQueue
  }

  getReconcileQueue () {
    return this.ensure().reconcileQueue
  }

  connectionOptions (): ConnectionOptions {
    return this.ensure().connection
  }

  async onModuleDestroy () {
    await Promise.allSettled([
      this.fireQueue?.close(),
      this.plannerQueue?.close(),
      this.reconcileQueue?.close()
    ])
    this.fireQueue = null
    this.plannerQueue = null
    this.reconcileQueue = null
    this.connection = null
  }

  private ensure () {
    if (this.fireQueue && this.plannerQueue && this.reconcileQueue && this.connection) {
      return {
        connection: this.connection,
        fireQueue: this.fireQueue,
        plannerQueue: this.plannerQueue,
        reconcileQueue: this.reconcileQueue
      }
    }
    if (!this.isEnabled()) {
      throw new Error('REDIS_URL is required for reminder scheduling.')
    }
    this.logger.log('Initializing BullMQ reminder queues')
    this.connection = createRedisConnectionOptions()
    const connection = this.connection
    this.fireQueue = new Queue(REMINDER_QUEUE.fire, { connection, defaultJobOptions })
    this.plannerQueue = new Queue(REMINDER_QUEUE.planner, { connection, defaultJobOptions })
    this.reconcileQueue = new Queue(REMINDER_QUEUE.reconcile, { connection, defaultJobOptions })
    return {
      connection: this.connection,
      fireQueue: this.fireQueue,
      plannerQueue: this.plannerQueue,
      reconcileQueue: this.reconcileQueue
    }
  }
}
