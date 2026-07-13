import { BackgroundJob, BackgroundJobStatus, NotificationChannel, NotificationDeliveryStatus, SubscriptionGrantStatus } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { BackgroundJobRunnerService } from '../src/background-jobs/background-job-runner.service'
import { BackgroundJobsService } from '../src/background-jobs/background-jobs.service'
import { NotificationDeliveryWorkerService } from '../src/notifications/notification-delivery-worker.service'
import { NotificationTemplateRegistryService } from '../src/notifications/notification-template-registry.service'
import { NotificationsService, WECHAT_NOTIFICATION_JOB_KIND } from '../src/notifications/notifications.service'
import { WechatNotificationClientService } from '../src/notifications/wechat-notification-client.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('NotificationTemplateRegistryService', () => {
  it('maps all real template field contracts', () => {
    const registry = new NotificationTemplateRegistryService()
    expect(Object.keys(registry.get('anniversary_reminder').buildData({ title: '相识日', occurrenceDate: '2026-07-12', offsetDays: 1 }))).toEqual(['thing1', 'time2', 'thing3', 'time4', 'thing5'])
    expect(Object.keys(registry.get('health_cycle_reminder').buildData({ expectedDate: '2026-07-20', daysUntil: 8, tip: '提前准备', lastMonthDate: '2026-06-22' }))).toEqual(['date1', 'number2', 'thing3', 'time4'])
    expect(Object.keys(registry.get('medicine_restock_reminder').buildData({ medicineName: '维生素', remainingQuantity: 2, purchaseQuantity: 1, tip: '记得补药' }))).toEqual(['thing2', 'number3', 'number4', 'thing5'])
    expect(Object.keys(registry.get('couple_note_reminder').buildData({ title: '买咖啡豆', remindAt: '2026-07-20 09:00', relatedPerson: '自己', tip: '该看一下这件小事了' }))).toEqual(['thing3', 'time2', 'thing6', 'thing5'])
    expect(registry.get('work_task_completion').buildData({ taskName: '整理菜单', startedAt: '2026-07-13T22:59:00+08:00', finishedAt: '2026-07-13T23:00:00+08:00', tip: '已完成' })).toEqual({
      thing7: { value: '整理菜单' },
      phrase5: { value: '已完成' },
      time11: { value: '2026-07-13 22:59' },
      time12: { value: '2026-07-13 23:00' },
      thing6: { value: '已完成' }
    })
  })
})

describe('NotificationsService', () => {
  const originalTemplate = process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID
  afterEach(() => { process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = originalTemplate; jest.restoreAllMocks() })

  it('keeps in-app delivery but does not enqueue WeChat without an accepted grant', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const upsert = jest.fn().mockResolvedValue({ id: 'in-app-1', status: NotificationDeliveryStatus.sent })
    const enqueue = jest.fn()
    const service = createNotificationsService({ notificationDelivery: { upsert }, subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.rejected, availableCount: 0 }) } }, { enqueue })

    await service.publish(notificationInput())

    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ channel: NotificationChannel.in_app, status: NotificationDeliveryStatus.sent }) }))
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('revives a failed generic WeChat delivery job', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const enqueue = jest.fn()
    const service = createNotificationsService({
      notificationDelivery: { upsert: jest.fn().mockResolvedValueOnce({ id: 'in-app-1', status: NotificationDeliveryStatus.sent }).mockResolvedValueOnce({ id: 'delivery-1', status: NotificationDeliveryStatus.failed }) },
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 1 }) }
    }, { enqueue })

    await service.publish(notificationInput())

    expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ kind: WECHAT_NOTIFICATION_JOB_KIND, dedupeKey: 'delivery-1', reviveFailed: true }))
  })

  it('creates a WeChat-only delivery for an authenticated template test', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const upsert = jest.fn().mockResolvedValue({ id: 'test-delivery-1', status: NotificationDeliveryStatus.pending })
    const enqueue = jest.fn()
    const service = new NotificationsService(
      { notificationDelivery: { upsert }, subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 1 }) } } as unknown as PrismaService,
      { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as unknown as CurrentSessionService,
      { enqueue } as unknown as BackgroundJobsService,
      new NotificationTemplateRegistryService()
    )

    await service.sendTest('user-1', 'anniversary_reminder')

    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ channel: NotificationChannel.wechat, sourceType: 'notification_test' }) }))
    expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ kind: WECHAT_NOTIFICATION_JOB_KIND, dedupeKey: 'test-delivery-1' }))
  })
})

describe('NotificationDeliveryWorkerService', () => {
  it('restores the reserved grant and records a failed WeChat response', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const update = jest.fn().mockResolvedValue({})
    const restoreGrant = { then: jest.fn() }
    const failDelivery = { then: jest.fn() }
    const transaction = jest.fn().mockResolvedValue([])
    const prisma = {
      notificationDelivery: {
        findUnique: jest.fn().mockResolvedValue({ id: 'delivery-1', userId: 'user-1', kind: 'anniversary_reminder', templateId: 'template-1', channel: NotificationChannel.wechat, status: NotificationDeliveryStatus.pending, payloadSnapshot: { title: '相识日', occurrenceDate: '2026-07-12', offsetDays: 1 }, user: { wechatOpenid: 'openid-1' } }),
        update: jest.fn().mockImplementation(({ data }) => data.status === NotificationDeliveryStatus.failed ? failDelivery : update())
      },
      subscriptionGrant: {
        findUnique: jest.fn().mockResolvedValue({ id: 'grant-1', status: SubscriptionGrantStatus.accepted, availableCount: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockReturnValue(restoreGrant)
      },
      $transaction: transaction
    }
    const worker = new NotificationDeliveryWorkerService(
      prisma as unknown as PrismaService,
      { register: jest.fn() } as unknown as BackgroundJobRunnerService,
      new NotificationTemplateRegistryService(),
      { send: jest.fn().mockRejectedValue(new Error('wechat_43101')) } as unknown as WechatNotificationClientService
    )
    const job = { id: 'job-1', payload: { deliveryId: 'delivery-1' }, status: BackgroundJobStatus.processing } as unknown as BackgroundJob

    await expect((worker as unknown as { handle: (job: BackgroundJob) => Promise<void> }).handle(job)).rejects.toThrow('wechat_43101')

    expect(transaction).toHaveBeenCalledWith([restoreGrant, failDelivery])
  })
})

function createNotificationsService (prisma: object, jobs: object) {
  return new NotificationsService(
    prisma as PrismaService,
    { getCurrentMembershipForUserId: jest.fn() } as unknown as CurrentSessionService,
    jobs as BackgroundJobsService,
    new NotificationTemplateRegistryService()
  )
}

function notificationInput () {
  return {
    householdId: 'household-1', userId: 'user-1', kind: 'anniversary_reminder' as const,
    sourceType: 'anniversary', sourceId: 'anniversary-1', dedupeKey: 'anniversary:anniversary-1:2026-07-12:1',
    payload: { title: '相识日', occurrenceDate: '2026-07-12', offsetDays: 1 }, scheduledAt: new Date('2026-07-11T00:00:00.000Z')
  }
}
