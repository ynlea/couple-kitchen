import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { PlatformFeatureFlagsResponseDto } from './feature-flags.dto'

export const ENABLE_SHARING_FEATURES_ACTION = 'enable_sharing_features'
export const DISABLE_SHARING_FEATURES_ACTION = 'disable_sharing_features'

const CACHE_TTL_MS = 5_000

interface CachedFlags {
  sharingEnabled: boolean
  updatedAt: string | null
  expiresAt: number
}

@Injectable()
export class FeatureFlagsService {
  private cache: CachedFlags | null = null

  constructor (private readonly prisma: PrismaService) {}

  async isSharingEnabled (): Promise<boolean> {
    const flags = await this.getPlatformFlags()
    return flags.sharingEnabled
  }

  async getPlatformFlags (): Promise<PlatformFeatureFlagsResponseDto> {
    const now = Date.now()
    if (this.cache && this.cache.expiresAt > now) {
      return {
        sharingEnabled: this.cache.sharingEnabled,
        updatedAt: this.cache.updatedAt
      }
    }

    // 复用平台审计日志持久化开关状态，免新增数据库表，同时天然保留完整审计轨迹
    const latest = await this.prisma.platformAdminAuditLog.findFirst({
      where: {
        action: {
          in: [ENABLE_SHARING_FEATURES_ACTION, DISABLE_SHARING_FEATURES_ACTION]
        }
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        action: true,
        toValue: true,
        createdAt: true
      }
    })

    const sharingEnabled = latest
      ? latest.action === ENABLE_SHARING_FEATURES_ACTION || latest.toValue === 'true'
      : process.env.SHARING_FEATURES_DEFAULT_ENABLED === 'true'

    const updatedAt = latest ? latest.createdAt.toISOString() : null
    this.cache = {
      sharingEnabled,
      updatedAt,
      expiresAt: now + CACHE_TTL_MS
    }

    return { sharingEnabled, updatedAt }
  }

  async setSharingEnabled (
    actorUserId: string,
    sharingEnabled: boolean,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<PlatformFeatureFlagsResponseDto> {
    const current = await this.getPlatformFlags()
    const action = sharingEnabled
      ? ENABLE_SHARING_FEATURES_ACTION
      : DISABLE_SHARING_FEATURES_ACTION

    const record = await this.prisma.platformAdminAuditLog.create({
      data: {
        actorUserId,
        action,
        fromValue: String(current.sharingEnabled),
        toValue: String(sharingEnabled),
        ip: meta?.ip ?? null,
        userAgent: meta?.userAgent ?? null
      },
      select: {
        createdAt: true
      }
    })

    const updatedAt = record.createdAt.toISOString()
    this.cache = {
      sharingEnabled,
      updatedAt,
      expiresAt: Date.now() + CACHE_TTL_MS
    }

    return { sharingEnabled, updatedAt }
  }
}
