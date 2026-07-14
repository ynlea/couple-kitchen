import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { NotificationPreference, Prisma, SubscriptionGrantStatus } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  ANNIVERSARY_REMINDER_OFFSETS,
  MEDICINE_REMAINING_DAY_THRESHOLDS,
  NOTIFICATION_SYNC_STATUSES,
  NotificationPreferencesResponseDto,
  NotificationSyncStatus,
  NotificationWechatStatus,
  PERIOD_START_REMINDER_OFFSETS,
  SyncNotificationPreferencesDto,
  UpdateNotificationPreferencesDto
} from './dto/notification-preference.dto'
import { NOTIFICATION_KINDS, NotificationKind, NotificationTemplateRegistryService } from './notification-template-registry.service'

export interface NotificationPreferenceRuntimeSettings {
  userId: string
  enabled: boolean
  workTaskEnabled: boolean
  anniversaryOffsets: number[]
  periodStartOffsets: number[]
  medicineRemainingDays: number[]
  quietHoursEnabled: boolean
  quietHours: {
    start: string
    end: string
  }
}

interface WechatSyncSnapshot {
  templateStatuses?: Partial<Record<NotificationKind, NotificationSyncStatus>>
  keepChoice?: boolean
  syncedAt?: string
}

interface WechatGrantSummary {
  kind: NotificationKind
  templateId: string
  status: 'accepted' | 'rejected' | 'none'
  availableCount: number
}

interface WechatSummary {
  status: NotificationWechatStatus
  hint: string
  keepChoice: boolean
  grants: WechatGrantSummary[]
}

@Injectable()
export class NotificationPreferencesService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly templates: NotificationTemplateRegistryService
  ) {}

  async getPreferences (userId: string): Promise<NotificationPreferencesResponseDto> {
    await this.getCurrentMembershipOrThrow(userId)
    const preference = await this.getOrCreatePreference(userId)
    return this.toResponse(preference, await this.buildWechatSummary(userId, preference))
  }

  async updatePreferences (
    userId: string,
    dto: UpdateNotificationPreferencesDto
  ): Promise<NotificationPreferencesResponseDto> {
    await this.getCurrentMembershipOrThrow(userId)
    await this.getOrCreatePreference(userId)
    const data: Prisma.NotificationPreferenceUpdateInput = {}

    if (dto.enabled !== undefined) {
      data.enabled = dto.enabled
    }
    if (dto.workTaskEnabled !== undefined) {
      data.workTaskEnabled = dto.workTaskEnabled
    }
    if (dto.anniversaryOffsets !== undefined) {
      data.anniversaryOffsets = this.normalizePresetOffsets(dto.anniversaryOffsets, ANNIVERSARY_REMINDER_OFFSETS, 'anniversaryOffsets')
    }
    if (dto.periodStartOffsets !== undefined) {
      data.periodStartOffsets = this.normalizePresetOffsets(dto.periodStartOffsets, PERIOD_START_REMINDER_OFFSETS, 'periodStartOffsets')
    }
    if (dto.medicineRemainingDays !== undefined) {
      data.medicineRemainingDays = this.normalizePresetOffsets(dto.medicineRemainingDays, MEDICINE_REMAINING_DAY_THRESHOLDS, 'medicineRemainingDays')
    }
    if (dto.quietHoursEnabled !== undefined) {
      data.quietHoursEnabled = dto.quietHoursEnabled
    }
    if (dto.quietHours !== undefined) {
      data.quietHoursStart = this.normalizeTime(dto.quietHours.start, 'quietHours.start')
      data.quietHoursEnd = this.normalizeTime(dto.quietHours.end, 'quietHours.end')
    }

    const preference = await this.prisma.notificationPreference.update({
      where: { userId },
      data
    })
    return this.toResponse(preference, await this.buildWechatSummary(userId, preference))
  }

  async syncPreferences (
    userId: string,
    dto: SyncNotificationPreferencesDto
  ): Promise<NotificationPreferencesResponseDto> {
    await this.getCurrentMembershipOrThrow(userId)
    const current = await this.getOrCreatePreference(userId)
    const syncedAt = new Date()
    const snapshot = this.mergeSyncSnapshot(current.wechatSyncSnapshot, dto, syncedAt)
    const preference = await this.prisma.notificationPreference.update({
      where: { userId },
      data: {
        wechatSyncSnapshot: snapshot as unknown as Prisma.InputJsonObject,
        wechatSyncedAt: syncedAt
      }
    })
    return this.toResponse(preference, await this.buildWechatSummary(userId, preference))
  }

  async getRuntimeSettings (userId: string): Promise<NotificationPreferenceRuntimeSettings> {
    const preference = await this.getOrCreatePreference(userId)
    return this.toRuntimeSettings(preference)
  }

  isInQuietHours (
    preference: NotificationPreferenceRuntimeSettings,
    now: Date,
    timezone: string
  ) {
    if (!preference.quietHoursEnabled) {
      return false
    }
    const current = this.getLocalMinutes(now, timezone)
    const start = this.parseTimeMinutes(preference.quietHours.start, 'quietHours.start')
    const end = this.parseTimeMinutes(preference.quietHours.end, 'quietHours.end')
    if (start === end) {
      return false
    }
    return start < end
      ? current >= start && current < end
      : current >= start || current < end
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }
    return membership
  }

  private async getOrCreatePreference (userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId },
      update: {}
    })
  }

  private normalizePresetOffsets (
    values: number[],
    allowed: readonly number[],
    fieldName: string
  ) {
    const unique = [...new Set(values)]
    if (!unique.length) {
      throw new BadRequestException(`${fieldName} requires at least one value.`)
    }
    for (const value of unique) {
      if (!Number.isInteger(value) || !allowed.includes(value)) {
        throw new BadRequestException(`${fieldName} contains unsupported value.`)
      }
    }
    return unique.sort((left, right) => right - left)
  }

  private normalizeTime (value: string, fieldName: string) {
    this.parseTimeMinutes(value, fieldName)
    return value
  }

  private parseTimeMinutes (value: string, fieldName: string) {
    const match = /^(\d{2}):(\d{2})$/.exec(value)
    if (!match) {
      throw new BadRequestException(`${fieldName} must be in HH:mm format.`)
    }
    const hour = Number(match[1])
    const minute = Number(match[2])
    if (hour > 23 || minute > 59) {
      throw new BadRequestException(`${fieldName} must be a valid time.`)
    }
    return hour * 60 + minute
  }

  private getLocalMinutes (date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date)
    const hour = Number(parts.find(part => part.type === 'hour')?.value)
    const minute = Number(parts.find(part => part.type === 'minute')?.value)
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) {
      throw new BadRequestException('Failed to resolve reminder quiet-hours time.')
    }
    return hour * 60 + minute
  }

  private mergeSyncSnapshot (
    value: unknown,
    dto: SyncNotificationPreferencesDto,
    syncedAt: Date
  ): WechatSyncSnapshot {
    const current = this.readSyncSnapshot(value)
    const templateStatuses = { ...(current.templateStatuses ?? {}) }
    for (const item of dto.templateStatuses ?? []) {
      if (!NOTIFICATION_KINDS.includes(item.kind)) {
        throw new BadRequestException('Unsupported notification kind.')
      }
      if (!NOTIFICATION_SYNC_STATUSES.includes(item.status)) {
        throw new BadRequestException('Unsupported notification sync status.')
      }
      templateStatuses[item.kind] = item.status
    }
    return {
      templateStatuses,
      keepChoice: dto.keepChoice ?? current.keepChoice ?? false,
      syncedAt: syncedAt.toISOString()
    }
  }

  private readSyncSnapshot (value: unknown): WechatSyncSnapshot {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return {}
    }
    const snapshot = value as {
      templateStatuses?: unknown
      keepChoice?: unknown
      syncedAt?: unknown
    }
    const templateStatuses: Partial<Record<NotificationKind, NotificationSyncStatus>> = {}
    if (snapshot.templateStatuses && typeof snapshot.templateStatuses === 'object' && !Array.isArray(snapshot.templateStatuses)) {
      const source = snapshot.templateStatuses as Record<string, unknown>
      for (const kind of NOTIFICATION_KINDS) {
        const status = source[kind]
        if (typeof status === 'string' && NOTIFICATION_SYNC_STATUSES.includes(status as NotificationSyncStatus)) {
          templateStatuses[kind] = status as NotificationSyncStatus
        }
      }
    }
    return {
      templateStatuses,
      keepChoice: snapshot.keepChoice === true,
      syncedAt: typeof snapshot.syncedAt === 'string' ? snapshot.syncedAt : undefined
    }
  }

  private async buildWechatSummary (
    userId: string,
    preference: NotificationPreference
  ): Promise<WechatSummary> {
    const snapshot = this.readSyncSnapshot(preference.wechatSyncSnapshot)
    const configs = NOTIFICATION_KINDS.map(kind => this.templates.get(kind))
    // Only evaluate kinds that currently have a template ID. A later-added kind
    // without env config must not force the whole WeChat switch into "missing".
    const configured = configs.filter((config): config is typeof config & { templateId: string } => Boolean(config.templateId))
    const configuredTemplateIds = configured.map(config => config.templateId)
    if (configuredTemplateIds.length === 0) {
      return {
        status: 'missing',
        hint: '微信提醒暂时不可用，请稍后再试。',
        keepChoice: snapshot.keepChoice ?? false,
        grants: []
      }
    }

    const grants = await this.prisma.subscriptionGrant.findMany({
      where: { userId, templateId: { in: configuredTemplateIds } }
    })
    const grantsByTemplate = new Map(grants.map(grant => [grant.templateId, grant]))
    const grantSummaries: WechatGrantSummary[] = configured.map(config => {
      const grant = grantsByTemplate.get(config.templateId)
      if (!grant) {
        return { kind: config.kind, templateId: config.templateId, status: 'none', availableCount: 0 }
      }
      return {
        kind: config.kind,
        templateId: config.templateId,
        status: grant.status === SubscriptionGrantStatus.accepted ? 'accepted' : 'rejected',
        availableCount: Math.max(0, grant.availableCount)
      }
    })
    const configuredKinds = configured.map(config => config.kind)
    const relevantSyncStatuses = configuredKinds
      .map(kind => snapshot.templateStatuses?.[kind])
      .filter((status): status is NotificationSyncStatus => Boolean(status))
    const hasBlockedSync = relevantSyncStatuses.some(status => status !== 'accepted')
    const hasRejectedGrant = grants.some(grant => grant.status === SubscriptionGrantStatus.rejected)
    if (hasBlockedSync || hasRejectedGrant) {
      return {
        status: 'blocked',
        hint: '微信订阅能力已关闭，请在微信设置中恢复后重新开启。',
        keepChoice: snapshot.keepChoice ?? false,
        grants: grantSummaries
      }
    }

    const keepChoice = snapshot.keepChoice === true
    const acceptedCount = configuredKinds.filter(kind => {
      const templateId = this.templates.get(kind).templateId
      if (!templateId) return false
      const grant = grantsByTemplate.get(templateId)
      return grant?.status === SubscriptionGrantStatus.accepted
    }).length
    const readyCount = configuredKinds.filter(kind => {
      const templateId = this.templates.get(kind).templateId
      if (!templateId) return false
      const grant = grantsByTemplate.get(templateId)
      return grant?.status === SubscriptionGrantStatus.accepted && grant.availableCount > 0
    }).length

    if (readyCount === configuredTemplateIds.length) {
      return { status: 'ready', hint: '微信提醒已准备好。', keepChoice, grants: grantSummaries }
    }
    if (readyCount > 0) {
      return { status: 'partial', hint: '部分提醒需要在下次操作时补充授权。', keepChoice, grants: grantSummaries }
    }
    if (acceptedCount > 0) {
      return { status: 'depleted', hint: '微信提醒需要在下次操作时重新确认。', keepChoice, grants: grantSummaries }
    }
    return { status: 'unknown', hint: '开启后会请求可用的微信提醒授权。', keepChoice, grants: grantSummaries }
  }

  private toRuntimeSettings (preference: NotificationPreference): NotificationPreferenceRuntimeSettings {
    return {
      userId: preference.userId,
      enabled: preference.enabled,
      workTaskEnabled: preference.workTaskEnabled,
      anniversaryOffsets: preference.anniversaryOffsets,
      periodStartOffsets: preference.periodStartOffsets,
      medicineRemainingDays: preference.medicineRemainingDays,
      quietHoursEnabled: preference.quietHoursEnabled,
      quietHours: {
        start: preference.quietHoursStart,
        end: preference.quietHoursEnd
      }
    }
  }

  private toResponse (
    preference: NotificationPreference,
    wechat: WechatSummary
  ): NotificationPreferencesResponseDto {
    const { grants, ...wechatSummary } = wechat
    return {
      enabled: preference.enabled,
      effectiveEnabled: preference.enabled && wechat.status !== 'blocked',
      workTaskEnabled: preference.workTaskEnabled,
      anniversaryOffsets: preference.anniversaryOffsets,
      periodStartOffsets: preference.periodStartOffsets,
      medicineRemainingDays: preference.medicineRemainingDays,
      quietHoursEnabled: preference.quietHoursEnabled,
      quietHours: {
        start: preference.quietHoursStart,
        end: preference.quietHoursEnd
      },
      wechat: wechatSummary,
      grants,
      wechatSyncedAt: preference.wechatSyncedAt?.toISOString() ?? null,
      updatedAt: preference.updatedAt.toISOString()
    }
  }
}
