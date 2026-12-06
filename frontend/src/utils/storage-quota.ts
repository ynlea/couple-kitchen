export const DEFAULT_STORAGE_QUOTA_MB = 800
export const HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE = 'HOUSEHOLD_STORAGE_QUOTA_EXCEEDED'

export interface HouseholdStorageSummary {
  usedBytes: number
  limitBytes: number
  defaultLimitBytes: number
  isCustomQuota: boolean
  remainingBytes: number
  usagePercent: number
  isNearLimit: boolean
  isOverLimit: boolean
  imageCount: number
}

export interface StorageQuotaExceededDetail {
  code: string
  message: string
  usedBytes: number
  limitBytes: number
  requestedBytes: number
  remainingBytes: number
}

const BYTES_PER_KB = 1024
const BYTES_PER_MB = 1024 * BYTES_PER_KB
const BYTES_PER_GB = 1024 * BYTES_PER_MB

/** 将字节数格式化为易读的 KB / MB / GB 文本 */
export function formatStorageBytes (bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  if (safe === 0) return '0 MB'
  if (safe < BYTES_PER_MB) {
    const kb = Math.max(1, Math.round(safe / BYTES_PER_KB))
    return `${kb} KB`
  }
  if (safe < BYTES_PER_GB) {
    return `${trimTrailingZero((safe / BYTES_PER_MB).toFixed(1))} MB`
  }
  return `${trimTrailingZero((safe / BYTES_PER_GB).toFixed(2))} GB`
}

export function extractStorageQuotaExceededDetail (error: unknown): StorageQuotaExceededDetail | null {
  if (!error || typeof error !== 'object') return null

  const candidate = error as { statusCode?: unknown; data?: unknown; message?: unknown }
  const data = candidate.data
  if (!data || typeof data !== 'object') {
    if (candidate.statusCode === 413) {
      return {
        code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
        message: typeof candidate.message === 'string' && candidate.message
          ? candidate.message
          : '家庭图片空间已满，请先清理闲置图片后再试。',
        usedBytes: 0,
        limitBytes: 0,
        requestedBytes: 0,
        remainingBytes: 0
      }
    }
    return null
  }

  const payload = data as Record<string, unknown>
  if (payload.code !== HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE) {
    return null
  }

  return {
    code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
    message: typeof payload.message === 'string' && payload.message
      ? payload.message
      : '家庭图片空间已满，请先清理闲置图片后再试。',
    usedBytes: toFiniteNumber(payload.usedBytes),
    limitBytes: toFiniteNumber(payload.limitBytes),
    requestedBytes: toFiniteNumber(payload.requestedBytes),
    remainingBytes: toFiniteNumber(payload.remainingBytes)
  }
}

export function isStorageQuotaExceededError (error: unknown): boolean {
  return extractStorageQuotaExceededDetail(error) !== null
}

function toFiniteNumber (value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
}

function trimTrailingZero (value: string): string {
  return value.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1')
}
