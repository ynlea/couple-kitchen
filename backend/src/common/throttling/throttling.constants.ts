import { ExecutionContext } from '@nestjs/common'

export const THROTTLER_NAME = {
  DEFAULT: 'default',
  AUTH: 'auth',
  OPENAPI: 'openapi'
} as const

const THROTTLER_LIMIT_METADATA_PREFIX = 'THROTTLER:LIMIT'

export interface NamedThrottleLimits {
  ttl: number
  limit: number
}

export interface AbuseProtectionConfig {
  default: NamedThrottleLimits
  auth: NamedThrottleLimits
  openapi: NamedThrottleLimits
  login: {
    maxFailures: number
    lockTtlMs: number
  }
  emailCode: {
    maxFailures: number
    lockTtlMs: number
  }
}

export interface ThrottleTrackerRequest {
  ip?: string
  headers?: Record<string, string | string[] | undefined>
  socket?: { remoteAddress?: string }
  currentOpenClient?: { keyId?: string }
  currentUser?: { id?: string }
  currentAdmin?: { id?: string }
}

function envInt (name: string, fallback: number): number {
  const raw = process.env[name]?.trim()
  if (!raw) {
    return fallback
  }

  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback
  }

  return Math.floor(parsed)
}

export function resolveAbuseProtectionConfig (): AbuseProtectionConfig {
  return {
    default: {
      ttl: envInt('THROTTLE_DEFAULT_TTL_MS', 60_000),
      limit: envInt('THROTTLE_DEFAULT_LIMIT', 120)
    },
    auth: {
      ttl: envInt('THROTTLE_AUTH_TTL_MS', 60_000),
      limit: envInt('THROTTLE_AUTH_LIMIT', 10)
    },
    openapi: {
      ttl: envInt('THROTTLE_OPENAPI_TTL_MS', 60_000),
      limit: envInt('THROTTLE_OPENAPI_LIMIT', 60)
    },
    login: {
      maxFailures: envInt('LOGIN_MAX_FAILURES', 5),
      lockTtlMs: envInt('LOGIN_LOCK_TTL_MS', 900_000)
    },
    emailCode: {
      maxFailures: envInt('EMAIL_CODE_MAX_FAILURES', 5),
      lockTtlMs: envInt('EMAIL_CODE_LOCK_TTL_MS', 900_000)
    }
  }
}

/** Route-level metadata for stricter auth endpoints. */
export function authRouteThrottle (): Record<string, { limit: () => number, ttl: () => number }> {
  return {
    [THROTTLER_NAME.AUTH]: {
      limit: () => resolveAbuseProtectionConfig().auth.limit,
      ttl: () => resolveAbuseProtectionConfig().auth.ttl
    }
  }
}

export function routeEnablesNamedThrottler (
  context: ExecutionContext,
  name: string
): boolean {
  const handler = context.getHandler()
  const classRef = context.getClass()
  const metadataKey = `${THROTTLER_LIMIT_METADATA_PREFIX}${name}`
  const fromHandler = Reflect.getMetadata(metadataKey, handler)
  const fromClass = Reflect.getMetadata(metadataKey, classRef)
  return fromHandler !== undefined || fromClass !== undefined
}

export function getClientIp (req: ThrottleTrackerRequest): string {
  const trustProxy = process.env.THROTTLE_TRUST_PROXY === 'true'
  if (trustProxy) {
    const forwarded = req.headers?.['x-forwarded-for']
    const value = Array.isArray(forwarded) ? forwarded[0] : forwarded
    if (typeof value === 'string' && value.trim()) {
      return value.split(',')[0]?.trim() || 'unknown'
    }
  }

  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip
  }

  const remote = req.socket?.remoteAddress
  if (typeof remote === 'string' && remote.trim()) {
    return remote
  }

  return 'unknown'
}

export const THROTTLE_ERROR_MESSAGE = '请求过于频繁，请稍后再试'
export const LOGIN_LOCK_ERROR_MESSAGE = '尝试过于频繁，请稍后再试'
export const EMAIL_CODE_LOCK_ERROR_MESSAGE = '验证码尝试过多，请稍后再试'
