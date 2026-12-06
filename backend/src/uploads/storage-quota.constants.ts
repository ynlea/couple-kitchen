export const BYTES_PER_MB = 1024 * 1024
export const BYTES_PER_GB = 1024 * BYTES_PER_MB

/** 所有家庭默认共享的图片空间上限（800 MB） */
export const DEFAULT_STORAGE_QUOTA_BYTES = 800 * BYTES_PER_MB
export const STORAGE_WARNING_RATIO = 0.8
export const ORPHAN_CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000
export const HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE = 'HOUSEHOLD_STORAGE_QUOTA_EXCEEDED'

export interface StorageQuotaRecordLike {
  quotaBytes: bigint | number | null
}

export interface EffectiveStorageQuota {
  limitBytes: number
  defaultLimitBytes: number
  isCustomQuota: boolean
}

/** 计算家庭实际生效的存储上限：未单独配置时使用默认 800 MB */
export function resolveEffectiveStorageQuota (
  quota: StorageQuotaRecordLike | null | undefined
): EffectiveStorageQuota {
  const rawCustom = quota?.quotaBytes != null ? Number(quota.quotaBytes) : null
  const hasCustom = rawCustom !== null && Number.isFinite(rawCustom) && rawCustom > 0
  const limitBytes = hasCustom ? Math.floor(rawCustom) : DEFAULT_STORAGE_QUOTA_BYTES

  return {
    limitBytes,
    defaultLimitBytes: DEFAULT_STORAGE_QUOTA_BYTES,
    isCustomQuota: hasCustom && limitBytes !== DEFAULT_STORAGE_QUOTA_BYTES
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
