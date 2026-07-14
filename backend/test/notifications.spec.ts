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
  const originalWorkTaskTemplate = process.env.WECHAT_WORK_TASK_TEMPLATE_ID
  afterEach(() => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = originalTemplate
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = originalWorkTaskTemplate
    jest.restoreAllMocks()
  })

  it('keeps in-app delivery but does not enqueue WeChat without an accepted grant', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const upsert = jest.fn().mockResolvedValue({ id: 'in-app-1', status: NotificationDeliveryStatus.sent })
    const enqueue = jest.fn()
    const service = createNotificationsService({
      notificationDelivery: { upsert },
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.rejected, availableCount: 0 }) },
      notificationPreference: { findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: {} }) }
    }, { enqueue })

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
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 1 }) },
      notificationPreference: { findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: {} }) }
    }, { enqueue })

    await service.publish(notificationInput())

    expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ kind: WECHAT_NOTIFICATION_JOB_KIND, dedupeKey: 'delivery-1', reviveFailed: true }))
  })

  it('does not enqueue WeChat when availableCount is 0 even if keepChoice is on', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const enqueue = jest.fn()
    const service = createNotificationsService({
      notificationDelivery: {
        upsert: jest.fn()
          .mockResolvedValueOnce({ id: 'in-app-1', status: NotificationDeliveryStatus.sent })
      },
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 0 }) },
      notificationPreference: { findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: { keepChoice: true } }) }
    }, { enqueue })

    await service.publish(notificationInput())

    expect(enqueue).not.toHaveBeenCalled()
  })

  it('skips work-task completion when availableCount is 0 even if keepChoice is on', async () => {
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = 'work-task-template'
    const enqueue = jest.fn()
    const service = createNotificationsService({
      notificationDelivery: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn()
      },
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 0 }) },
      notificationPreference: {
        findUnique: jest.fn().mockResolvedValue({
          wechatSyncSnapshot: {
            keepChoice: true,
            templateStatuses: { work_task_completion: 'accepted' }
          }
        })
      }
    }, { enqueue })

    const status = await service.publishWorkTaskCompletion({
      householdId: 'household-1',
      userId: 'user-1',
      taskId: 'task-1',
      taskName: '整理菜单',
      startedAt: '2026-07-14T10:00:00+08:00',
      finishedAt: '2026-07-14T10:05:00+08:00',
      tip: '已完成',
      enabled: true
    })

    expect(status).toBe('skipped_no_grant')
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('queues work-task completion only when availableCount is positive', async () => {
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = 'work-task-template'
    const enqueue = jest.fn()
    const service = createNotificationsService({
      notificationDelivery: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn()
          .mockResolvedValueOnce({ id: 'in-app-1', status: NotificationDeliveryStatus.sent })
          .mockResolvedValueOnce({ id: 'wechat-1', status: NotificationDeliveryStatus.pending })
      },
      subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 2 }) },
      notificationPreference: {
        findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: {} })
      }
    }, { enqueue })

    const status = await service.publishWorkTaskCompletion({
      householdId: 'household-1',
      userId: 'user-1',
      taskId: 'task-2',
      taskName: '部署',
      startedAt: '2026-07-14T10:00:00+08:00',
      finishedAt: '2026-07-14T10:05:00+08:00',
      tip: '上线成功',
      enabled: true
    })

    expect(status).toBe('queued')
    expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ kind: WECHAT_NOTIFICATION_JOB_KIND }))
  })

  it('creates a WeChat-only delivery for an authenticated template test', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const upsert = jest.fn().mockResolvedValue({ id: 'test-delivery-1', status: NotificationDeliveryStatus.pending })
    const enqueue = jest.fn()
    const service = new NotificationsService(
      {
        notificationDelivery: { upsert },
        subscriptionGrant: { findUnique: jest.fn().mockResolvedValue({ status: SubscriptionGrantStatus.accepted, availableCount: 1 }) },
        notificationPreference: { findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: {} }) }
      } as unknown as PrismaService,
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

describe('NotificationsService.saveGrants', () => {
  it('saves multiple grant items in order', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'tpl-anniversary'
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = 'tpl-work'
    const upsert = jest.fn()
      .mockResolvedValueOnce({ id: 'g1' })
      .mockResolvedValueOnce({ id: 'g2' })
    const service = createNotificationsService({
      subscriptionGrant: { upsert }
    }, { enqueue: jest.fn() })

    const result = await service.saveGrants('user-1', [
      { kind: 'anniversary_reminder', status: SubscriptionGrantStatus.accepted },
      { kind: 'work_task_completion', status: SubscriptionGrantStatus.rejected }
    ])

    expect(result).toEqual({ count: 2 })
    expect(upsert).toHaveBeenCalledTimes(2)
    expect(upsert).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: { userId_templateId: { userId: 'user-1', templateId: 'tpl-anniversary' } },
      create: expect.objectContaining({ availableCount: 1, status: SubscriptionGrantStatus.accepted })
    }))
    expect(upsert).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: { userId_templateId: { userId: 'user-1', templateId: 'tpl-work' } },
      create: expect.objectContaining({ availableCount: 0, status: SubscriptionGrantStatus.rejected })
    }))
  })
})

describe('NotificationPreferencesService grants', () => {
  const originalTemplate = process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID
  const originalHealth = process.env.WECHAT_HEALTH_CYCLE_TEMPLATE_ID
  const originalMedicine = process.env.WECHAT_MEDICINE_RESTOCK_TEMPLATE_ID
  const originalNote = process.env.WECHAT_COUPLE_NOTE_TEMPLATE_ID
  const originalWork = process.env.WECHAT_WORK_TASK_TEMPLATE_ID

  afterEach(() => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = originalTemplate
    process.env.WECHAT_HEALTH_CYCLE_TEMPLATE_ID = originalHealth
    process.env.WECHAT_MEDICINE_RESTOCK_TEMPLATE_ID = originalMedicine
    process.env.WECHAT_COUPLE_NOTE_TEMPLATE_ID = originalNote
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = originalWork
    jest.restoreAllMocks()
  })

  it('returns per-kind availableCount for configured templates', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'tpl-anniversary'
    process.env.WECHAT_HEALTH_CYCLE_TEMPLATE_ID = 'tpl-health'
    process.env.WECHAT_MEDICINE_RESTOCK_TEMPLATE_ID = 'tpl-medicine'
    process.env.WECHAT_COUPLE_NOTE_TEMPLATE_ID = 'tpl-note'
    process.env.WECHAT_WORK_TASK_TEMPLATE_ID = 'tpl-work'

    const { NotificationPreferencesService } = await import('../src/notifications/notification-preferences.service')
    const prisma = {
      notificationPreference: {
        upsert: jest.fn().mockResolvedValue({
          userId: 'user-1',
          enabled: true,
          workTaskEnabled: true,
          anniversaryOffsets: [1, 0],
          periodStartOffsets: [1, 0],
          medicineRemainingDays: [3, 1],
          quietHoursEnabled: false,
          quietHoursStart: '22:00',
          quietHoursEnd: '08:00',
          wechatSyncSnapshot: { keepChoice: true, templateStatuses: { work_task_completion: 'accepted' } },
          wechatSyncedAt: null,
          updatedAt: new Date('2026-07-14T00:00:00.000Z')
        })
      },
      subscriptionGrant: {
        findMany: jest.fn().mockResolvedValue([
          { templateId: 'tpl-anniversary', status: SubscriptionGrantStatus.accepted, availableCount: 7 },
          { templateId: 'tpl-work', status: SubscriptionGrantStatus.accepted, availableCount: 0 }
        ])
      }
    }
    const service = new NotificationPreferencesService(
      prisma as unknown as PrismaService,
      { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ householdId: 'household-1' }) } as never,
      new NotificationTemplateRegistryService()
    )

    const response = await service.getPreferences('user-1')

    expect(response.grants).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'anniversary_reminder', templateId: 'tpl-anniversary', status: 'accepted', availableCount: 7 }),
      expect.objectContaining({ kind: 'health_cycle_reminder', templateId: 'tpl-health', status: 'none', availableCount: 0 }),
      expect.objectContaining({ kind: 'work_task_completion', templateId: 'tpl-work', status: 'accepted', availableCount: 0 })
    ]))
    expect(response.grants).toHaveLength(5)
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
      notificationPreference: {
        findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: {} })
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

  it('consumes availableCount even when keepChoice is on', async () => {
    process.env.WECHAT_ANNIVERSARY_TEMPLATE_ID = 'template-1'
    const updateMany = jest.fn().mockResolvedValue({ count: 1 })
    const deliveryUpdate = jest.fn().mockResolvedValue({})
    const send = jest.fn().mockResolvedValue(undefined)
    const prisma = {
      notificationDelivery: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'delivery-1',
          userId: 'user-1',
          kind: 'anniversary_reminder',
          templateId: 'template-1',
          channel: NotificationChannel.wechat,
          status: NotificationDeliveryStatus.pending,
          payloadSnapshot: { title: '相识日', occurrenceDate: '2026-07-12', offsetDays: 1 },
          user: { wechatOpenid: 'openid-1' }
        }),
        update: deliveryUpdate
      },
      subscriptionGrant: {
        findUnique: jest.fn().mockResolvedValue({ id: 'grant-1', status: SubscriptionGrantStatus.accepted, availableCount: 3 }),
        updateMany
      },
      notificationPreference: {
        findUnique: jest.fn().mockResolvedValue({ wechatSyncSnapshot: { keepChoice: true } })
      }
    }
    const worker = new NotificationDeliveryWorkerService(
      prisma as unknown as PrismaService,
      { register: jest.fn() } as unknown as BackgroundJobRunnerService,
      new NotificationTemplateRegistryService(),
      { send } as unknown as WechatNotificationClientService
    )
    const job = { id: 'job-1', payload: { deliveryId: 'delivery-1' }, status: BackgroundJobStatus.processing } as unknown as BackgroundJob

    await (worker as unknown as { handle: (job: BackgroundJob) => Promise<void> }).handle(job)

    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'grant-1', availableCount: { gt: 0 } }),
      data: { availableCount: { decrement: 1 } }
    }))
    expect(send).toHaveBeenCalled()
    expect(deliveryUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: NotificationDeliveryStatus.sent })
    }))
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
