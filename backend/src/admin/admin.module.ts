import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { AdminAuthController, AdminPlatformController } from './admin-auth.controller'
import { AdminAuthService } from './admin-auth.service'
import { AdminMenuController } from './admin-menu.controller'
import { AdminMenuService } from './admin-menu.service'
import { AdminUploadsController } from './admin-uploads.controller'
import { PlatformAuditService } from './platform-audit.service'
import { PlatformHouseholdsService } from './platform-households.service'
import { PlatformUsersService } from './platform-users.service'

@Module({
  imports: [
    AuthModule,
    UploadsModule
  ],
  controllers: [
    AdminAuthController,
    AdminPlatformController,
    AdminMenuController,
    AdminUploadsController
  ],
  providers: [
    AdminAuthService,
    AdminMenuService,
    PlatformUsersService,
    PlatformHouseholdsService,
    PlatformAuditService
  ]
})
export class AdminModule {}
