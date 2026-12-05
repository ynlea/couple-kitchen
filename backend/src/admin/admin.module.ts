import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { ToolboxModule } from '../toolbox/toolbox.module'
import { UploadsModule } from '../uploads/uploads.module'
import {
  AdminAuthController,
  AdminPlatformController,
} from './admin-auth.controller'
import { AdminAuthService } from './admin-auth.service'
import { AdminHouseholdController } from './admin-household.controller'
import { AdminMenuController } from './admin-menu.controller'
import { AdminMenuService } from './admin-menu.service'
import { AdminUploadsController } from './admin-uploads.controller'
import { AdminSettingsController } from './admin-settings.controller'
import { HouseholdOverviewService } from './household-overview.service'
import { PlatformAuditService } from './platform-audit.service'
import { PlatformHouseholdsService } from './platform-households.service'
import { PlatformUsersService } from './platform-users.service'

@Module({
  imports: [
    AuthModule,
    UploadsModule,
    ToolboxModule,
    HealthCycleModule,
    NotificationsModule,
  ],
  controllers: [
    AdminAuthController,
    AdminPlatformController,
    AdminHouseholdController,
    AdminMenuController,
    AdminUploadsController,
    AdminSettingsController,
  ],
  providers: [
    AdminAuthService,
    AdminMenuService,
    HouseholdOverviewService,
    PlatformUsersService,
    PlatformHouseholdsService,
    PlatformAuditService,
  ],
  exports: [AdminMenuService, HouseholdOverviewService],
})
export class AdminModule {}
