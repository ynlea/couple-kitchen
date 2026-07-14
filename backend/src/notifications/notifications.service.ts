import { BadRequestException, Injectable } from '@nestjs/common'
import { NotificationChannel, NotificationDeliveryStatus, Prisma, SubscriptionGrantStatus } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { CurrentSessionService } from '../auth/current-session.service'
import { BackgroundJobsService } from '../background-jobs/background-jobs.service'
import { PrismaService } from '../prisma/prisma.service'
import type { NotificationKind } from './notification-template-registry.service'
import { NotificationTemplateRegistryService } from './notification-template-registry.service'

export const WECHAT_NOTIFICATION_JOB_KIND = 'wechat_notification_delivery'

interface PublishNotificationInput {
  householdId: string
  userId: string
  kind: NotificationKind
  sourceType: string
  sourceId: string
  dedupeKey: string
  payload: Prisma.InputJsonObject
  scheduledAt: Date
}

@Injectable()
export class NotificationsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly jobs: BackgroundJobsService,
    private readonly templates: NotificationTemplateRegistryService
  ) {}

  getTemplateConfig (kind: string) {
    const template = this.templates.get(kind)
    return { kind: template.kind, templateId: template.templateId }
  }

  async saveGrant (userId: string, kind: string, status: SubscriptionGrantStatus) {
    const template = this.templates.get(kind)
    if (!template.templateId) throw new BadRequestException('Notification template is not configured.')
    return this.prisma.subscriptionGrant.upsert({
      where: { userId_templateId: { userId, templateId: template.templateId } },
      create: { userId, templateId: template.templateId, status, availableCount: status === SubscriptionGrantStatus.accepted ? 1 : 0 },
      update: { status, availableCount: status === SubscriptionGrantStatus.accepted ? { increment: 1 } : 0 }
    })
  }

  async saveGrants (
    userId: string,
    items: Array<{ kind: string, status: SubscriptionGrantStatus }>
  ) {
    const results = []
    for (const item of items) {
      results.push(await this.saveGrant(userId, item.kind, item.status))
    }
    return { count: results.length }
  }

  async listInApp (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!membership) return []
    return this.prisma.notificationDelivery.findMany({
      where: { userId, householdId: membership.householdId, channel: NotificationChannel.in_app, status: NotificationDeliveryStatus.sent },
      orderBy: { scheduledAt: 'desc' },
      take: 50
    })
  }

  async publish (input: PublishNotificationInput) {
    const common = {
      householdId: input.householdId,
      userId: input.userId,
      kind: input.kind,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      dedupeKey: input.dedupeKey,
      payloadSnapshot: input.payload,
      scheduledAt: input.scheduledAt
    }
    await this.prisma.notificationDelivery.upsert({
      where: { householdId_userId_channel_dedupeKey: { householdId: input.householdId, userId: input.userId, channel: NotificationChannel.in_app, dedupeKey: input.dedupeKey } },
      create: { ...common, channel: NotificationChannel.in_app, status: NotificationDeliveryStatus.sent, sentAt: input.scheduledAt },
      update: {}
    })

    await this.enqueueWechat(common)
  }

  async sendTest (userId: string, kind: string) {
    const template = this.templates.get(kind)
    if (!template.templateId) throw new BadRequestException('Notification template is not configured.')
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!membership) throw new BadRequestException('User does not belong to a household.')
    const now = new Date()
    const today = dateKey(now)
    const previousMonth = new Date(now)
    previousMonth.setUTCDate(previousMonth.getUTCDate() - 28)
    const payloads: Record<NotificationKind, Prisma.InputJsonObject> = {
      anniversary_reminder: { title: '纪念日测试', occurrenceDate: today, offsetDays: 0 },
      health_cycle_reminder: { expectedDate: today, daysUntil: 0, tip: '这是一条经期提醒测试', lastMonthDate: dateKey(previousMonth) },
      medicine_restock_reminder: { medicineName: '测试药品', remainingQuantity: 1, purchaseQuantity: 1, tip: '这是一条补药提醒测试' },
      couple_note_reminder: { title: '备忘提醒测试', remindAt: `${today} 09:00`, relatedPerson: '自己', tip: '该看一下这件小事了' },
      work_task_completion: { taskName: '工作任务测试', startedAt: `${today} 09:00`, finishedAt: `${today} 09:01`, tip: '任务已完成' }
    }
    if (!this.templates.isKind(kind)) throw new BadRequestException('Unsupported notification kind.')
    const delivery = await this.enqueueWechat({
      householdId: membership.householdId,
      userId,
      kind,
      sourceType: 'notification_test',
      sourceId: userId,
      dedupeKey: `test:${kind}:${randomUUID()}`,
      payloadSnapshot: payloads[kind],
      scheduledAt: now
    }, true)
    if (!delivery) throw new BadRequestException('Authorize this template before sending a test message.')
    return { deliveryId: delivery.id, status: delivery.status }
  }

  async publishWorkTaskCompletion (input: {
    householdId: string
    userId: string
    taskId: string
    taskName: string
    startedAt: string
    finishedAt: string
    tip: string
    enabled: boolean
  }): Promise<'queued' | 'duplicate' | 'skipped_preference' | 'skipped_template_missing' | 'skipped_no_grant'> {
    if (!input.enabled) return 'skipped_preference'
    const template = this.templates.get('work_task_completion')
    if (!template.templateId) return 'skipped_template_missing'
    const grant = await this.prisma.subscriptionGrant.findUnique({ where: { userId_templateId: { userId: input.userId, templateId: template.templateId } } })
    if (!canSendWechatWithGrant(grant)) return 'skipped_no_grant'
    const dedupeKey = `work-task-completion:${input.taskId}`
    const existing = await this.prisma.notificationDelivery.findUnique({
      where: { householdId_userId_channel_dedupeKey: { householdId: input.householdId, userId: input.userId, channel: NotificationChannel.wechat, dedupeKey } }
    })
    if (existing) return 'duplicate'
    await this.publish({
      householdId: input.householdId,
      userId: input.userId,
      kind: 'work_task_completion',
      sourceType: 'open_platform_work_task',
      sourceId: input.taskId,
      dedupeKey,
      payload: { taskName: input.taskName, startedAt: input.startedAt, finishedAt: input.finishedAt, tip: input.tip },
      scheduledAt: new Date()
    })
    return 'queued'
  }

  private async enqueueWechat (common: {
    householdId: string
    userId: string
    kind: NotificationKind
    sourceType: string
    sourceId: string
    dedupeKey: string
    payloadSnapshot: Prisma.InputJsonObject
    scheduledAt: Date
  }, requireGrant = false) {
    const template = this.templates.get(common.kind)
    if (!template.templateId) {
      if (requireGrant) throw new BadRequestException('Notification template is not configured.')
      return null
    }
    const grant = await this.prisma.subscriptionGrant.findUnique({ where: { userId_templateId: { userId: common.userId, templateId: template.templateId } } })
    if (!canSendWechatWithGrant(grant)) return null

    const delivery = await this.prisma.notificationDelivery.upsert({
      where: { householdId_userId_channel_dedupeKey: { householdId: common.householdId, userId: common.userId, channel: NotificationChannel.wechat, dedupeKey: common.dedupeKey } },
      create: { ...common, templateId: template.templateId, channel: NotificationChannel.wechat },
      update: {}
    })
    if (delivery.status === NotificationDeliveryStatus.pending || delivery.status === NotificationDeliveryStatus.failed) {
      await this.jobs.enqueue({ kind: WECHAT_NOTIFICATION_JOB_KIND, dedupeKey: delivery.id, householdId: common.householdId, payload: { deliveryId: delivery.id }, reviveFailed: true })
    }
    return delivery
  }
}

export function canSendWechatWithGrant (
  grant: { status: SubscriptionGrantStatus, availableCount: number } | null | undefined
): boolean {
  return grant?.status === SubscriptionGrantStatus.accepted && grant.availableCount >= 1
}

function dateKey (date: Date) {
  return date.toISOString().slice(0, 10)
}
