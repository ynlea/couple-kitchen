import { BadRequestException } from '@nestjs/common'
import { StorageTier } from '@prisma/client'

export const BYTES_PER_MB = 1024 * 1024
export const BYTES_PER_GB = 1024 * BYTES_PER_MB
export const DAY_MS = 24 * 60 * 60 * 1000

export const FREE_STORAGE_QUOTA_BYTES = 200 * BYTES_PER_MB
export const STORAGE_WARNING_RATIO = 0.8
export const ORPHAN_CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000
export const HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE = 'HOUSEHOLD_STORAGE_QUOTA_EXCEEDED'

export type StorageBillingCycle = 'monthly' | 'yearly'

export const STORAGE_BILLING_CYCLE_DAYS: Record<StorageBillingCycle, number> = {
  monthly: 30,
  yearly: 365
}

export interface StorageTierDefinition {
  tier: StorageTier
  rank: number
  label: string
  quotaBytes: number
  monthlyPriceCents: number
  yearlyPriceCents: number
}

export const STORAGE_TIER_DEFINITIONS: Record<StorageTier, StorageTierDefinition> = {
  [StorageTier.free]: {
    tier: StorageTier.free,
    rank: 0,
    label: '免费版',
    quotaBytes: FREE_STORAGE_QUOTA_BYTES,
    monthlyPriceCents: 0,
    yearlyPriceCents: 0
  },
  [StorageTier.basic_2gb]: {
    tier: StorageTier.basic_2gb,
    rank: 1,
    label: '2 GB 扩容',
    quotaBytes: 2 * BYTES_PER_GB,
    monthlyPriceCents: 600,
    yearlyPriceCents: 5000
  },
  [StorageTier.plus_5gb]: {
    tier: StorageTier.plus_5gb,
    rank: 2,
    label: '5 GB 扩容',
    quotaBytes: 5 * BYTES_PER_GB,
    monthlyPriceCents: 1200,
    yearlyPriceCents: 9800
  },
  [StorageTier.pro_10gb]: {
    tier: StorageTier.pro_10gb,
    rank: 3,
    label: '10 GB 扩容',
    quotaBytes: 10 * BYTES_PER_GB,
    monthlyPriceCents: 1800,
    yearlyPriceCents: 16800
  }
}

export const PAID_STORAGE_TIER_CATALOG: StorageTierDefinition[] = [
  STORAGE_TIER_DEFINITIONS[StorageTier.basic_2gb],
  STORAGE_TIER_DEFINITIONS[StorageTier.plus_5gb],
  STORAGE_TIER_DEFINITIONS[StorageTier.pro_10gb]
]

export interface StorageQuotaRecordLike {
  tier: StorageTier
  expiresAt: Date | null
  bonusBytes: bigint | number
}

export interface EffectiveStorageEntitlement {
  configuredTier: StorageTier
  activeTier: StorageTier
  tierLabel: string
  expiresAt: Date | null
  isExpired: boolean
  baseLimitBytes: number
  bonusBytes: number
  limitBytes: number
}

export function getStorageTierDefinition (tier: StorageTier): StorageTierDefinition {
  return STORAGE_TIER_DEFINITIONS[tier] ?? STORAGE_TIER_DEFINITIONS[StorageTier.free]
}

/** 根据当前时间计算家庭实际生效的存储档位与总上限 */
export function resolveEffectiveStorageEntitlement (
  quota: StorageQuotaRecordLike | null | undefined,
  now = new Date()
): EffectiveStorageEntitlement {
  const configuredTier = quota?.tier ?? StorageTier.free
  const rawBonus = quota ? Number(quota.bonusBytes) : 0
  const bonusBytes = Number.isFinite(rawBonus) && rawBonus > 0 ? Math.floor(rawBonus) : 0
  const expiresAt = quota?.expiresAt ?? null

  const isPaidConfigured = configuredTier !== StorageTier.free
  const isActivePaid = isPaidConfigured && Boolean(expiresAt && expiresAt.getTime() > now.getTime())
  const isExpired = isPaidConfigured && !isActivePaid
  const activeTier = isActivePaid ? configuredTier : StorageTier.free
  const plan = getStorageTierDefinition(activeTier)

  return {
    configuredTier,
    activeTier,
    tierLabel: plan.label,
    expiresAt: isActivePaid ? expiresAt : (isExpired ? expiresAt : null),
    isExpired,
    baseLimitBytes: plan.quotaBytes,
    bonusBytes,
    limitBytes: plan.quotaBytes + bonusBytes
  }
}

export interface TierGrantCalculationInput {
  currentTier: StorageTier
  currentExpiresAt: Date | null
  targetTier: StorageTier
  durationDays: number
  now?: Date
}

export interface TierGrantCalculationResult {
  nextTier: StorageTier
  nextExpiresAt: Date
  isUpgrade: boolean
  convertedRemainingMs: number
}

/**
 * 计算续费或低档升高级后的新档位与到期时间：
 * - 免费或已过期：从当前时间起直接累加 durationDays
 * - 同档续费：在当前到期时间基础上顺延 durationDays
 * - 低档升高级：剩余未用时长按月单价比例折算为目标档位时长，再加上本次 durationDays
 */
export function calculateTierGrantResult (
  input: TierGrantCalculationInput
): TierGrantCalculationResult {
  const now = input.now ?? new Date()
  if (input.targetTier === StorageTier.free) {
    throw new BadRequestException('目标扩容档位不能为免费版')
  }
  if (!Number.isInteger(input.durationDays) || input.durationDays <= 0) {
    throw new BadRequestException('扩容天数必须为正整数')
  }

  const effective = resolveEffectiveStorageEntitlement(
    {
      tier: input.currentTier,
      expiresAt: input.currentExpiresAt,
      bonusBytes: 0n
    },
    now
  )
  const targetPlan = getStorageTierDefinition(input.targetTier)
  const durationMs = input.durationDays * DAY_MS

  if (effective.activeTier === StorageTier.free || !effective.expiresAt) {
    return {
      nextTier: input.targetTier,
      nextExpiresAt: new Date(now.getTime() + durationMs),
      isUpgrade: false,
      convertedRemainingMs: 0
    }
  }

  const currentPlan = getStorageTierDefinition(effective.activeTier)
  if (targetPlan.rank < currentPlan.rank) {
    throw new BadRequestException('当前已有更高容量档位生效中，暂不支持降级购买')
  }

  if (targetPlan.rank === currentPlan.rank) {
    return {
      nextTier: input.targetTier,
      nextExpiresAt: new Date(effective.expiresAt.getTime() + durationMs),
      isUpgrade: false,
      convertedRemainingMs: 0
    }
  }

  const remainingMs = Math.max(0, effective.expiresAt.getTime() - now.getTime())
  const convertedRemainingMs = Math.floor(
    remainingMs * (currentPlan.monthlyPriceCents / targetPlan.monthlyPriceCents)
  )

  return {
    nextTier: input.targetTier,
    nextExpiresAt: new Date(now.getTime() + convertedRemainingMs + durationMs),
    isUpgrade: true,
    convertedRemainingMs
  }
}

const HOUSEHOLD_KEY_MARKER = 'households/'
const PUBLIC_UPLOAD_MARKER = '/uploads/public/'
const VARIANT_SUFFIX_PATTERN = /\.(thumbnail|display)\.webp$/i

/** 从对象键、公开访问地址或带参数链接中提取规范化的 households/ 原始对象键 */
export function normalizeReferencedObjectKey (raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  const withoutHash = trimmed.split('#')[0] ?? trimmed
  const bare = withoutHash.split('?')[0] ?? withoutHash

  let candidate = ''
  const publicIdx = bare.indexOf(PUBLIC_UPLOAD_MARKER)
  if (publicIdx >= 0) {
    candidate = bare.slice(publicIdx + PUBLIC_UPLOAD_MARKER.length)
  } else if (bare.startsWith(HOUSEHOLD_KEY_MARKER)) {
    candidate = bare
  } else {
    const markerIdx = bare.indexOf(`/${HOUSEHOLD_KEY_MARKER}`)
    if (markerIdx >= 0) {
      candidate = bare.slice(markerIdx + 1)
    }
  }

  if (!candidate) return null

  const decoded = candidate
    .split('/')
    .map(part => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })
    .filter(Boolean)
    .join('/')

  if (!decoded.startsWith(HOUSEHOLD_KEY_MARKER)) return null
  return decoded.replace(VARIANT_SUFFIX_PATTERN, '')
}

/** 递归扫描任意 JSON 快照，提取其中出现的所有 households/ 原始对象键 */
export function collectReferencedObjectKeysFromJson (value: unknown, out: Set<string>): void {
  if (typeof value === 'string') {
    const key = normalizeReferencedObjectKey(value)
    if (key) out.add(key)
    return
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectReferencedObjectKeysFromJson(item, out)
    }
    return
  }

  if (value && typeof value === 'object') {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      collectReferencedObjectKeysFromJson(entry, out)
    }
  }
}
