import {
  BadRequestException,
  HttpStatus,
  Injectable,
  PayloadTooLargeException
} from '@nestjs/common'
import { StorageQuotaChangeReason, StorageTier } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { HouseholdStorageSummaryDto, StoragePlanCatalogItemDto } from './dto/household-storage.dto'
import {
  calculateTierGrantResult,
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  PAID_STORAGE_TIER_CATALOG,
  resolveEffectiveStorageEntitlement,
  STORAGE_WARNING_RATIO,
  type StorageQuotaRecordLike
} from './storage-quota.constants'

export interface AdjustHouseholdStorageQuotaInput {
  householdId: string
  actorUserId: string
  mode: 'grant' | 'set'
  tier?: StorageTier
  durationDays?: number
  expiresAt?: Date | null
  bonusBytes?: number
  note?: string | null
  now?: Date
}

export interface AdjustHouseholdStorageQuotaResult {
  fromSnapshot: {
    tier: StorageTier
    expiresAt: string | null
    bonusBytes: number
  }
  toSnapshot: {
    tier: StorageTier
    expiresAt: string | null
    bonusBytes: number
  }
  summary: HouseholdStorageSummaryDto
}

@Injectable()
export class StorageQuotaService {
  private readonly householdLocks = new Map<string, Promise<void>>()

  constructor (private readonly prisma: PrismaService) {}

  getPlansCatalog (): StoragePlanCatalogItemDto[] {
    return PAID_STORAGE_TIER_CATALOG.map(item => ({
      tier: item.tier,
      label: item.label,
      quotaBytes: item.quotaBytes,
      monthlyPriceCents: item.monthlyPriceCents,
      yearlyPriceCents: item.yearlyPriceCents
    }))
  }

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
    householdId: string,
    now = new Date()
  ): Promise<HouseholdStorageSummaryDto> {
    const [quota, usage] = await Promise.all([
      this.prisma.householdStorageQuota.findUnique({
        where: { householdId },
        select: {
          tier: true,
          expiresAt: true,
          bonusBytes: true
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
    return this.buildSummary(quota, usedBytes, usage._count._all, now)
  }

  /** 批量获取多个家庭的空间统计，避免列表查询 N+1 */
  async getHouseholdStorageSummariesBatch (
    householdIds: string[],
    now = new Date()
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
          tier: true,
          expiresAt: true,
          bonusBytes: true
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
          usage?.imageCount ?? 0,
          now
        )
      )
    }

    return result
  }

  async assertCanUpload (
    householdId: string,
    requestedBytes: number,
    now = new Date()
  ): Promise<HouseholdStorageSummaryDto> {
    const summary = await this.getHouseholdStorageSummary(householdId, now)
    const normalizedRequested = Math.max(0, Math.floor(requestedBytes))

    if (summary.usedBytes + normalizedRequested > summary.limitBytes) {
      throw new PayloadTooLargeException({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
        message: '家庭图片空间已满，请先清理闲置图片或前往「家庭管理」扩容。',
        usedBytes: summary.usedBytes,
        limitBytes: summary.limitBytes,
        requestedBytes: normalizedRequested,
        remainingBytes: summary.remainingBytes
      })
    }

    return summary
  }

  /** 管理员调整家庭空间档位、有效期或赠送额度，并写入配额变更流水 */
  async adjustHouseholdStorageQuota (
    input: AdjustHouseholdStorageQuotaInput
  ): Promise<AdjustHouseholdStorageQuotaResult> {
    const now = input.now ?? new Date()
    if (
      input.bonusBytes !== undefined &&
      (!Number.isInteger(input.bonusBytes) || input.bonusBytes < 0)
    ) {
      throw new BadRequestException('赠送空间字节数必须为非负整数')
    }

    const updated = await this.prisma.$transaction(async tx => {
      const existing = await tx.householdStorageQuota.findUnique({
        where: { householdId: input.householdId },
        select: {
          tier: true,
          expiresAt: true,
          bonusBytes: true
        }
      })

      const fromTier = existing?.tier ?? StorageTier.free
      const fromExpiresAt = existing?.expiresAt ?? null
      const fromBonusBytes = existing?.bonusBytes ?? 0n

      let toTier = fromTier
      let toExpiresAt = fromExpiresAt
      let toBonusBytes = input.bonusBytes !== undefined
        ? BigInt(input.bonusBytes)
        : fromBonusBytes
      let reason: StorageQuotaChangeReason = StorageQuotaChangeReason.admin_adjust

      if (input.mode === 'grant') {
        if (input.tier && input.tier !== StorageTier.free) {
          if (!input.durationDays) {
            throw new BadRequestException('发放扩容档位时必须指定有效天数')
          }
          const grant = calculateTierGrantResult({
            currentTier: fromTier,
            currentExpiresAt: fromExpiresAt,
            targetTier: input.tier,
            durationDays: input.durationDays,
            now
          })
          toTier = grant.nextTier
          toExpiresAt = grant.nextExpiresAt
          reason = grant.isUpgrade
            ? StorageQuotaChangeReason.upgrade
            : StorageQuotaChangeReason.admin_adjust
        } else if (input.bonusBytes === undefined) {
          throw new BadRequestException('请至少选择扩容档位或设置赠送额度')
        }
      } else {
        if (input.tier !== undefined) {
          toTier = input.tier
          if (toTier === StorageTier.free) {
            toExpiresAt = null
          } else if (input.expiresAt !== undefined) {
            toExpiresAt = input.expiresAt
          } else if (!toExpiresAt || toExpiresAt.getTime() <= now.getTime()) {
            throw new BadRequestException('设置付费档位时必须指定未来的到期时间')
          }
        } else if (input.expiresAt !== undefined) {
          if (toTier === StorageTier.free && input.expiresAt !== null) {
            throw new BadRequestException('免费版不支持设置到期时间')
          }
          toExpiresAt = input.expiresAt
        }
      }

      if (toTier !== StorageTier.free && (!toExpiresAt || Number.isNaN(toExpiresAt.getTime()))) {
        throw new BadRequestException('付费档位必须包含有效的到期时间')
      }

      const saved = await tx.householdStorageQuota.upsert({
        where: { householdId: input.householdId },
        create: {
          householdId: input.householdId,
          tier: toTier,
          expiresAt: toExpiresAt,
          bonusBytes: toBonusBytes,
          updatedByUserId: input.actorUserId
        },
        update: {
          tier: toTier,
          expiresAt: toExpiresAt,
          bonusBytes: toBonusBytes,
          updatedByUserId: input.actorUserId
        },
        select: {
          tier: true,
          expiresAt: true,
          bonusBytes: true
        }
      })

      await tx.householdStorageQuotaLog.create({
        data: {
          householdId: input.householdId,
          actorUserId: input.actorUserId,
          reason,
          fromTier,
          toTier: saved.tier,
          fromExpiresAt,
          toExpiresAt: saved.expiresAt,
          fromBonusBytes,
          toBonusBytes: saved.bonusBytes,
          note: input.note?.trim() || null
        }
      })

      return {
        fromSnapshot: {
          tier: fromTier,
          expiresAt: fromExpiresAt?.toISOString() ?? null,
          bonusBytes: Number(fromBonusBytes)
        },
        toSnapshot: {
          tier: saved.tier,
          expiresAt: saved.expiresAt?.toISOString() ?? null,
          bonusBytes: Number(saved.bonusBytes)
        }
      }
    })

    const summary = await this.getHouseholdStorageSummary(input.householdId, now)
    return {
      ...updated,
      summary
    }
  }

  private buildSummary (
    quota: StorageQuotaRecordLike | null | undefined,
    usedBytes: number,
    imageCount: number,
    now: Date
  ): HouseholdStorageSummaryDto {
    const entitlement = resolveEffectiveStorageEntitlement(quota, now)
    const safeUsed = Math.max(0, Math.floor(usedBytes))
    const remainingBytes = Math.max(0, entitlement.limitBytes - safeUsed)
    const rawPercent = entitlement.limitBytes > 0
      ? (safeUsed / entitlement.limitBytes) * 100
      : 100
    const usagePercent = Math.round(rawPercent * 10) / 10

    return {
      usedBytes: safeUsed,
      limitBytes: entitlement.limitBytes,
      baseLimitBytes: entitlement.baseLimitBytes,
      bonusBytes: entitlement.bonusBytes,
      remainingBytes,
      usagePercent,
      isNearLimit: entitlement.limitBytes > 0 && (safeUsed / entitlement.limitBytes) >= STORAGE_WARNING_RATIO,
      isOverLimit: safeUsed >= entitlement.limitBytes,
      imageCount,
      tier: entitlement.activeTier,
      configuredTier: entitlement.configuredTier,
      tierLabel: entitlement.tierLabel,
      expiresAt: entitlement.expiresAt?.toISOString() ?? null,
      isExpired: entitlement.isExpired,
      plans: this.getPlansCatalog()
    }
  }
}

function resolveAggregatedUsedBytes (sum: { storageBytes?: number | null; size?: number | null } | undefined): number {
  const storageBytes = sum?.storageBytes ?? 0
  if (storageBytes > 0) return storageBytes
  return sum?.size ?? 0
}
