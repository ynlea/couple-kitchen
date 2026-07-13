import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { OpenApiKeyGuard } from './guards/open-api-key.guard'
import { OpenPlatformAdminController } from './open-platform-admin.controller'
import { OpenPlatformAgentController } from './open-platform-agent.controller'
import { OpenPlatformKeyService } from './open-platform-key.service'
import { OpenPlatformQueryService } from './open-platform-query.service'

@Module({
  imports: [
    AuthModule,
    HealthCycleModule,
    NotificationsModule
  ],
  controllers: [
    OpenPlatformAdminController,
    OpenPlatformAgentController
  ],
  providers: [
    OpenApiKeyGuard,
    OpenPlatformKeyService,
    OpenPlatformQueryService
  ],
  exports: [
    OpenPlatformKeyService
  ]
})
export class OpenPlatformModule {}
