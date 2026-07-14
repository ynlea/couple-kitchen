import { Injectable, OnModuleInit } from '@nestjs/common'
import { BackgroundJob, NotificationChannel, NotificationDeliveryStatus, SubscriptionGrantStatus } from '@prisma/client'
import { BackgroundJobRunnerService } from '../background-jobs/background-job-runner.service'
import { PrismaService } from '../prisma/prisma.service'
import { canSendWechatWithGrant, WECHAT_NOTIFICATION_JOB_KIND } from './notifications.service'
import { NotificationTemplateRegistryService } from './notification-template-registry.service'
import { WechatNotificationClientService } from './wechat-notification-client.service'

@Injectable()
export class NotificationDeliveryWorkerService implements OnModuleInit {
  constructor (
    private readonly prisma: PrismaService,
    private readonly runner: BackgroundJobRunnerService,
    private readonly templates: NotificationTemplateRegistryService,
    private readonly wechat: WechatNotificationClientService
  ) {}

  onModuleInit () {
    this.runner.register(WECHAT_NOTIFICATION_JOB_KIND, job => this.handle(job))
  }

  private async handle (job: BackgroundJob) {
    const payload = job.payload as { deliveryId?: unknown }
    if (typeof payload.deliveryId !== 'string') throw new Error('Invalid notification job payload.')
    const delivery = await this.prisma.notificationDelivery.findUnique({ where: { id: payload.deliveryId }, include: { user: true } })
    if (!delivery || delivery.channel !== NotificationChannel.wechat || delivery.status === NotificationDeliveryStatus.sent) return
    if (!delivery.templateId) throw new Error('Notification delivery template is missing.')

    const grant = await this.prisma.subscriptionGrant.findUnique({ where: { userId_templateId: { userId: delivery.userId, templateId: delivery.templateId } } })
    if (!canSendWechatWithGrant(grant) || !grant) {
      await this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: NotificationDeliveryStatus.skipped, errorCode: 'no_grant' } })
      return
    }

    // Always reserve one local send before calling WeChat, including open-platform work-task completions.
    const reserved = await this.prisma.subscriptionGrant.updateMany({
      where: { id: grant.id, status: SubscriptionGrantStatus.accepted, availableCount: { gt: 0 } },
      data: { availableCount: { decrement: 1 } }
    })
    if (reserved.count !== 1) {
      await this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: NotificationDeliveryStatus.skipped, errorCode: 'no_grant' } })
      return
    }

    try {
      const template = this.templates.get(delivery.kind)
      const notificationPayload = asObject(delivery.payloadSnapshot)
      await this.wechat.send({ openid: delivery.user.wechatOpenid, templateId: delivery.templateId, page: template.page, data: template.buildData(notificationPayload) })
      await this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: NotificationDeliveryStatus.sent, sentAt: new Date(), errorCode: null } })
    } catch (error) {
      const code = error instanceof Error ? error.message.slice(0, 100) : 'wechat_failed'
      await this.prisma.$transaction([
        this.prisma.subscriptionGrant.update({ where: { id: grant.id }, data: { availableCount: { increment: 1 } } }),
        this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: NotificationDeliveryStatus.failed, errorCode: code } })
      ])
      throw error
    }
  }
}

function asObject (value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid notification payload snapshot.')
  return value as Record<string, unknown>
}
