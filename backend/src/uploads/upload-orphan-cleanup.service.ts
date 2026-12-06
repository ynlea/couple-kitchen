import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { clearInterval, clearTimeout, setInterval, setTimeout } from 'node:timers'
import { PrismaService } from '../prisma/prisma.service'
import {
  collectReferencedObjectKeysFromJson,
  normalizeReferencedObjectKey,
  ORPHAN_CLEANUP_GRACE_MS
} from './storage-quota.constants'
import { UploadsService } from './uploads.service'

const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000
const INITIAL_DELAY_MS = 15 * 60 * 1000
const DEFAULT_BATCH_SIZE = 100

export interface OrphanCleanupOptions {
  now?: Date
  graceMs?: number
  batchSize?: number
  dryRun?: boolean
}

export interface OrphanCleanupResult {
  scanned: number
  kept: number
  deleted: number
  failed: number
  freedBytes: number
  deletedObjectKeys: string[]
}

@Injectable()
export class UploadOrphanCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UploadOrphanCleanupService.name)
  private initialTimer: ReturnType<typeof setTimeout> | null = null
  private intervalTimer: ReturnType<typeof setInterval> | null = null
  private isRunning = false

  constructor (
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService
  ) {}

  onModuleInit () {
    if (
      process.env.NODE_ENV === 'test' ||
      process.env.UPLOAD_ORPHAN_CLEANUP_ENABLED === 'false'
    ) {
      return
    }

    this.initialTimer = setTimeout(() => {
      void this.runScheduledCleanup()
    }, INITIAL_DELAY_MS)
    this.initialTimer.unref()

    this.intervalTimer = setInterval(() => {
      void this.runScheduledCleanup()
    }, CLEANUP_INTERVAL_MS)
    this.intervalTimer.unref()
  }

  onModuleDestroy () {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer)
      this.initialTimer = null
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer)
      this.intervalTimer = null
    }
  }

  private async runScheduledCleanup () {
    if (this.isRunning) return
    this.isRunning = true
    try {
      const result = await this.cleanup()
      if (result.deleted > 0 || result.failed > 0) {
        this.logger.log(
          `Orphan image cleanup finished: scanned=${result.scanned}, deleted=${result.deleted}, kept=${result.kept}, failed=${result.failed}, freedBytes=${result.freedBytes}`
        )
      }
    } catch (error) {
      this.logger.warn(
        `Orphan image cleanup pass failed: ${error instanceof Error ? error.message : String(error)}`
      )
    } finally {
      this.isRunning = false
    }
  }

  /**
   * 扫描上传超过宽限期（默认 24 小时）且全库无业务引用的孤立图片，
   * 先删除对象存储中的原图与衍生图，再移除上传记录释放家庭配额。
   */
  async cleanup (options: OrphanCleanupOptions = {}): Promise<OrphanCleanupResult> {
    const now = options.now ?? new Date()
    const graceMs = options.graceMs ?? ORPHAN_CLEANUP_GRACE_MS
    const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE
    const dryRun = options.dryRun ?? false
    const cutoff = new Date(now.getTime() - graceMs)

    const candidates = await this.prisma.uploadedObject.findMany({
      where: {
        createdAt: { lte: cutoff },
        journalSupplementImages: { none: {} }
      },
      orderBy: { createdAt: 'asc' },
      take: batchSize,
      select: {
        id: true,
        householdId: true,
        ownerUserId: true,
        bucket: true,
        objectKey: true,
        size: true,
        storageBytes: true
      }
    })

    const result: OrphanCleanupResult = {
      scanned: candidates.length,
      kept: 0,
      deleted: 0,
      failed: 0,
      freedBytes: 0,
      deletedObjectKeys: []
    }

    if (candidates.length === 0) {
      return result
    }

    const candidatesByHousehold = new Map<string, typeof candidates>()
    for (const candidate of candidates) {
      const bucketList = candidatesByHousehold.get(candidate.householdId) ?? []
      bucketList.push(candidate)
      candidatesByHousehold.set(candidate.householdId, bucketList)
    }

    for (const [householdId, group] of candidatesByHousehold) {
      const ownerIds = [...new Set(group.map(item => item.ownerUserId).filter((id): id is string => Boolean(id)))]
      const referencedKeys = await this.collectReferencedObjectKeysForHousehold(householdId, ownerIds)

      for (const candidate of group) {
        const normalizedKey = normalizeReferencedObjectKey(candidate.objectKey) ?? candidate.objectKey
        if (referencedKeys.has(normalizedKey)) {
          result.kept += 1
          continue
        }

        const bytes = candidate.storageBytes > 0 ? candidate.storageBytes : candidate.size
        if (dryRun) {
          result.deleted += 1
          result.freedBytes += bytes
          result.deletedObjectKeys.push(candidate.objectKey)
          continue
        }

        try {
          await this.uploadsService.deleteObjectWithVariants(candidate.bucket, candidate.objectKey)
          await this.prisma.uploadedObject.delete({
            where: { id: candidate.id }
          })
          result.deleted += 1
          result.freedBytes += bytes
          result.deletedObjectKeys.push(candidate.objectKey)
        } catch (error) {
          if (isForeignKeyRestrictionError(error)) {
            result.kept += 1
            continue
          }
          result.failed += 1
        }
      }
    }

    return result
  }

  /**
   * 汇总指定家庭内全部 7 类业务与快照引用到的原始对象键：
   * 菜品图、菜谱步骤图、订单快照图、评价图、手账补充图与事件快照、药箱图、纪念日封面、成员头像。
   */
  private async collectReferencedObjectKeysForHousehold (
    householdId: string,
    candidateOwnerIds: string[]
  ): Promise<Set<string>> {
    const [
      dishes,
      dishImages,
      recipeSteps,
      orderItems,
      dishReviews,
      medicines,
      anniversaries,
      journalEvents,
      users
    ] = await Promise.all([
      this.prisma.dish.findMany({
        where: { category: { householdId } },
        select: { imageObjectKey: true, imageUrl: true }
      }),
      this.prisma.dishImage.findMany({
        where: { dish: { category: { householdId } } },
        select: { imageObjectKey: true, imageUrl: true }
      }),
      this.prisma.dishRecipeStep.findMany({
        where: { recipe: { householdId } },
        select: { imageObjectKey: true, imageUrl: true }
      }),
      this.prisma.orderItem.findMany({
        where: { order: { householdId }, dishImageSnapshot: { not: null } },
        select: { dishImageSnapshot: true }
      }),
      this.prisma.dishReview.findMany({
        where: { householdId },
        select: { photoObjectKey: true, photoUrl: true }
      }),
      this.prisma.medicine.findMany({
        where: { householdId },
        select: { imageObjectKey: true, imageUrl: true }
      }),
      this.prisma.anniversary.findMany({
        where: { householdId, coverObjectKey: { not: null } },
        select: { coverObjectKey: true }
      }),
      this.prisma.journalEvent.findMany({
        where: { householdId },
        select: { payloadSnapshot: true }
      }),
      this.prisma.user.findMany({
        where: {
          OR: [
            { memberships: { some: { householdId } } },
            ...(candidateOwnerIds.length > 0 ? [{ id: { in: candidateOwnerIds } }] : [])
          ]
        },
        select: { avatarUrl: true }
      })
    ])

    const referenced = new Set<string>()
    const addRaw = (raw: string | null | undefined) => {
      const key = normalizeReferencedObjectKey(raw)
      if (key) referenced.add(key)
    }

    for (const item of dishes) {
      addRaw(item.imageObjectKey)
      addRaw(item.imageUrl)
    }
    for (const item of dishImages) {
      addRaw(item.imageObjectKey)
      addRaw(item.imageUrl)
    }
    for (const item of recipeSteps) {
      addRaw(item.imageObjectKey)
      addRaw(item.imageUrl)
    }
    for (const item of orderItems) {
      addRaw(item.dishImageSnapshot)
    }
    for (const item of dishReviews) {
      addRaw(item.photoObjectKey)
      addRaw(item.photoUrl)
    }
    for (const item of medicines) {
      addRaw(item.imageObjectKey)
      addRaw(item.imageUrl)
    }
    for (const item of anniversaries) {
      addRaw(item.coverObjectKey)
    }
    for (const item of journalEvents) {
      collectReferencedObjectKeysFromJson(item.payloadSnapshot, referenced)
    }
    for (const item of users) {
      addRaw(item.avatarUrl)
    }

    return referenced
  }
}

function isForeignKeyRestrictionError (error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003'
}
