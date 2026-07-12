import { Injectable } from '@nestjs/common'
import { BackgroundJobStatus, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

const DEFAULT_LEASE_MS = 60_000
const RETRY_BASE_MS = 5_000

@Injectable()
export class BackgroundJobsService {
  constructor (private readonly prisma: PrismaService) {}

  enqueue (input: {
    kind: string
    dedupeKey: string
    payload?: Prisma.InputJsonValue
    householdId?: string | null
    availableAt?: Date
    maxAttempts?: number
    reviveFailed?: boolean
  }) {
    return this.prisma.backgroundJob.upsert({
      where: {
        kind_dedupeKey: {
          kind: input.kind,
          dedupeKey: input.dedupeKey
        }
      },
      create: {
        kind: input.kind,
        dedupeKey: input.dedupeKey,
        payload: input.payload ?? {},
        householdId: input.householdId,
        availableAt: input.availableAt,
        maxAttempts: input.maxAttempts
      },
      update: {}
    }).then(job => {
      if (!input.reviveFailed || job.status !== BackgroundJobStatus.failed) return job
      return this.prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: BackgroundJobStatus.queued,
          availableAt: input.availableAt ?? new Date(),
          attempts: 0,
          leaseOwner: null,
          leaseExpiresAt: null,
          lastError: null,
          completedAt: null
        }
      })
    })
  }

  async claimNext (workerId: string, kinds: string[], leaseMs = DEFAULT_LEASE_MS) {
    if (!workerId.trim() || kinds.length === 0) return null

    const now = new Date()
    const leaseExpiresAt = new Date(now.getTime() + leaseMs)

    return this.prisma.$transaction(async tx => {
      const candidate = await tx.backgroundJob.findFirst({
        where: {
          kind: { in: kinds },
          attempts: { lt: tx.backgroundJob.fields.maxAttempts },
          OR: [
            {
              status: BackgroundJobStatus.queued,
              availableAt: { lte: now }
            },
            {
              status: BackgroundJobStatus.processing,
              leaseExpiresAt: { lt: now }
            }
          ]
        },
        orderBy: [{ availableAt: 'asc' }, { createdAt: 'asc' }]
      })

      if (!candidate) return null

      const claimed = await tx.backgroundJob.updateMany({
        where: {
          id: candidate.id,
          attempts: candidate.attempts,
          OR: [
            { status: BackgroundJobStatus.queued },
            {
              status: BackgroundJobStatus.processing,
              leaseExpiresAt: candidate.leaseExpiresAt
            }
          ]
        },
        data: {
          status: BackgroundJobStatus.processing,
          leaseOwner: workerId,
          leaseExpiresAt,
          attempts: { increment: 1 },
          lastError: null
        }
      })

      if (claimed.count !== 1) return null
      return tx.backgroundJob.findUnique({ where: { id: candidate.id } })
    })
  }

  async complete (jobId: string, workerId: string) {
    const result = await this.prisma.backgroundJob.updateMany({
      where: {
        id: jobId,
        status: BackgroundJobStatus.processing,
        leaseOwner: workerId
      },
      data: {
        status: BackgroundJobStatus.succeeded,
        completedAt: new Date(),
        leaseOwner: null,
        leaseExpiresAt: null,
        lastError: null
      }
    })
    return result.count === 1
  }

  async fail (jobId: string, workerId: string, error: unknown) {
    const job = await this.prisma.backgroundJob.findFirst({
      where: {
        id: jobId,
        status: BackgroundJobStatus.processing,
        leaseOwner: workerId
      }
    })
    if (!job) return false

    const terminal = job.attempts >= job.maxAttempts
    const delayMs = RETRY_BASE_MS * Math.pow(2, Math.max(0, job.attempts - 1))
    const message = this.normalizeError(error)
    const result = await this.prisma.backgroundJob.updateMany({
      where: {
        id: job.id,
        status: BackgroundJobStatus.processing,
        leaseOwner: workerId
      },
      data: {
        status: terminal ? BackgroundJobStatus.failed : BackgroundJobStatus.queued,
        availableAt: terminal ? job.availableAt : new Date(Date.now() + delayMs),
        leaseOwner: null,
        leaseExpiresAt: null,
        lastError: message
      }
    })
    return result.count === 1
  }

  private normalizeError (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    return message.slice(0, 1000)
  }
}
