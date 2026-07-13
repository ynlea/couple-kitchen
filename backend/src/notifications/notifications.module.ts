import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module'
import { NotificationPreferencesService } from './notification-preferences.service'
import { NotificationDeliveryWorkerService } from './notification-delivery-worker.service'
import { NotificationTemplateRegistryService } from './notification-template-registry.service'
import { NotificationsController } from './notifications.controller'
import { NotificationsService } from './notifications.service'
import { WechatNotificationClientService } from './wechat-notification-client.service'

@Module({
  imports: [AuthModule, BackgroundJobsModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationPreferencesService, NotificationTemplateRegistryService, NotificationDeliveryWorkerService, WechatNotificationClientService],
  exports: [NotificationsService, NotificationPreferencesService, NotificationTemplateRegistryService]
})
export class NotificationsModule {}
