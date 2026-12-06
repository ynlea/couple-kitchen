import {
  BadRequestException,
  HttpStatus,
  Injectable,
  PayloadTooLargeException
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { HouseholdStorageSummaryDto } from './dto/household-storage.dto'
import {
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  resolveEffectiveStorageQuota,
  STORAGE_WARNING_RATIO,
  type StorageQuotaRecordLike
} from './storage-quota.constants'

export interface AdjustHouseholdStorageQuotaInput {
  householdId: string
  actorUserId: string
  /** 自定义总空间字节数；传 null 表示恢复默认 800 MB */
  quotaBytes: number | null
  note?: string | null
}

export interface AdjustHouseholdStorageQuotaResult {
  fromSnapshot: {
    quotaBytes: number | null
  }
  toSnapshot: {
    quotaBytes: number | null
  }
  summary: HouseholdStorageSummaryDto
}

@Injectable()
export class StorageQuotaService {
  private readonly householdLocks = new Map<string, Promise<void>>()

  constructor (private readonly prisma: PrismaService) {}

  /** 对同一家庭的图片上传做轻量串行化，防止并发选图打穿配额 */
  async withHouseholdUploadLock<T> (householdId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.householdLocks.get(householdId) ?? Promise.resolve()
    let release!: () => void
    const current = new Promise<void>(resolve => {
      release = resolve
    })
    const chained = previous.then(() => current)
    this.householdLocks.set(householdId, chained)

    await previous
    try {
      return await task()
    } finally {
      release()
      if (this.householdLocks.get(householdId) === chained) {
        this.householdLocks.delete(householdId)
      }
    }
  }

  async getHouseholdStorageSummary (
    householdId: string
  ): Promise<HouseholdStorageSummaryDto> {
    const [quota, usage] = await Promise.all([
      this.prisma.householdStorageQuota.findUnique({
        where: { householdId },
        select: {
          quotaBytes: true
        }
      }),
      this.prisma.uploadedObject.aggregate({
        where: { householdId },
        _sum: {
          storageBytes: true,
          size: true
        },
        _count: {
          _all: true
        }
      })
    ])

    const usedBytes = resolveAggregatedUsedBytes(usage._sum)
    return this.buildSummary(quota, usedBytes, usage._count._all)
  }

  /** 批量获取多个家庭的空间统计，避免列表查询 N+1 */
  async getHouseholdStorageSummariesBatch (
    householdIds: string[]
  ): Promise<Map<string, HouseholdStorageSummaryDto>> {
    const result = new Map<string, HouseholdStorageSummaryDto>()
    if (householdIds.length === 0) {
      return result
    }

    const uniqueIds = [...new Set(householdIds)]
    const [quotas, groupedUsage] = await Promise.all([
      this.prisma.householdStorageQuota.findMany({
        where: { householdId: { in: uniqueIds } },
        select: {
          householdId: true,
          quotaBytes: true
        }
      }),
      this.prisma.uploadedObject.groupBy({
        by: ['householdId'],
        where: { householdId: { in: uniqueIds } },
        _sum: {
          storageBytes: true,
          size: true
        },
        _count: {
          _all: true
        }
      })
    ])

    const quotaMap = new Map(quotas.map(item => [item.householdId, item]))
    const usageMap = new Map(
      groupedUsage.map(item => [
        item.householdId,
        {
          usedBytes: resolveAggregatedUsedBytes(item._sum),
          imageCount: item._count._all
        }
      ])
    )

    for (const householdId of uniqueIds) {
      const usage = usageMap.get(householdId)
      result.set(
        householdId,
        this.buildSummary(
          quotaMap.get(householdId),
          usage?.usedBytes ?? 0,
          usage?.imageCount ?? 0
        )
      )
    }

    return result
  }

  async assertCanUpload (
    householdId: string,
    requestedBytes: number
  ): Promise<HouseholdStorageSummaryDto> {
    const summary = await this.getHouseholdStorageSummary(householdId)
    const normalizedRequested = Math.max(0, Math.floor(requestedBytes))

    if (summary.usedBytes + normalizedRequested > summary.limitBytes) {
      throw new PayloadTooLargeException({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
        message: '家庭图片空间已满，请先清理闲置图片后再试。',
        usedBytes: summary.usedBytes,
        limitBytes: summary.limitBytes,
        requestedBytes: normalizedRequested,
        remainingBytes: summary.remainingBytes
      })
    }

    return summary
  }

  /** 平台管理员调整家庭存储上限（null 表示恢复默认 800 MB），并记录变更流水 */
  async adjustHouseholdStorageQuota (
    input: AdjustHouseholdStorageQuotaInput
  ): Promise<AdjustHouseholdStorageQuotaResult> {
    if (
      input.quotaBytes !== null &&
      (!Number.isInteger(input.quotaBytes) || input.quotaBytes <= 0)
    ) {
      throw new BadRequestException('存储空间上限必须为正整数字节数或 null')
    }

    const updated = await this.prisma.$transaction(async tx => {
      const existing = await tx.householdStorageQuota.findUnique({
        where: { householdId: input.householdId },
        select: {
          quotaBytes: true
        }
      })

      const fromQuotaBytes = existing?.quotaBytes ?? null
      const toQuotaBytes = input.quotaBytes !== null ? BigInt(input.quotaBytes) : null

      const saved = await tx.householdStorageQuota.upsert({
        where: { householdId: input.householdId },
        create: {
          householdId: input.householdId,
          quotaBytes: toQuotaBytes,
          updatedByUserId: input.actorUserId
        },
        update: {
          quotaBytes: toQuotaBytes,
          updatedByUserId: input.actorUserId
        },
        select: {
          quotaBytes: true
        }
      })

      await tx.householdStorageQuotaLog.create({
        data: {
          householdId: input.householdId,
          actorUserId: input.actorUserId,
          fromQuotaBytes,
          toQuotaBytes: saved.quotaBytes,
          note: input.note?.trim() || null
        }
      })

      return {
        fromSnapshot: {
          quotaBytes: fromQuotaBytes !== null ? Number(fromQuotaBytes) : null
        },
        toSnapshot: {
          quotaBytes: saved.quotaBytes !== null ? Number(saved.quotaBytes) : null
        }
      }
    })

    const summary = await this.getHouseholdStorageSummary(input.householdId)
    return {
      ...updated,
      summary
    }
  }

  private buildSummary (
    quota: StorageQuotaRecordLike | null | undefined,
    usedBytes: number,
    imageCount: number
  ): HouseholdStorageSummaryDto {
    const effective = resolveEffectiveStorageQuota(quota)
    const safeUsed = Math.max(0, Math.floor(usedBytes))
    const remainingBytes = Math.max(0, effective.limitBytes - safeUsed)
    const rawPercent = effective.limitBytes > 0
      ? (safeUsed / effective.limitBytes) * 100
      : 100
    const usagePercent = Math.round(rawPercent * 10) / 10

    return {
      usedBytes: safeUsed,
      limitBytes: effective.limitBytes,
      defaultLimitBytes: effective.defaultLimitBytes,
      isCustomQuota: effective.isCustomQuota,
      remainingBytes,
      usagePercent,
      isNearLimit: effective.limitBytes > 0 && (safeUsed / effective.limitBytes) >= STORAGE_WARNING_RATIO,
      isOverLimit: safeUsed >= effective.limitBytes,
      imageCount
    }
  }
}

function resolveAggregatedUsedBytes (sum: { storageBytes?: number | null; size?: number | null } | undefined): number {
  const storageBytes = sum?.storageBytes ?? 0
  if (storageBytes > 0) return storageBytes
  return sum?.size ?? 0
}
