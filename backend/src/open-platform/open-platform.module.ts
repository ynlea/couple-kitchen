import { Module } from '@nestjs/common'
import { AdminModule } from '../admin/admin.module'
import { AuthModule } from '../auth/auth.module'
import { DishReviewsModule } from '../dish-reviews/dish-reviews.module'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { OrdersModule } from '../orders/orders.module'
import { RecipesModule } from '../recipes/recipes.module'
import { ShoppingListModule } from '../shopping-list/shopping-list.module'
import { ToolboxModule } from '../toolbox/toolbox.module'
import { UploadsModule } from '../uploads/uploads.module'
import { OpenApiKeyGuard } from './guards/open-api-key.guard'
import { OpenPlatformMcpController } from './mcp/open-platform-mcp.controller'
import { OpenPlatformMcpService } from './mcp/open-platform-mcp.service'
import { OpenPlatformMcpToolsService } from './mcp/open-platform-mcp-tools.service'
import { OpenPlatformAdminController } from './open-platform-admin.controller'
import { OpenPlatformAgentController } from './open-platform-agent.controller'
import { OpenPlatformKeyService } from './open-platform-key.service'
import { OpenPlatformQueryService } from './open-platform-query.service'

@Module({
  imports: [
    AdminModule,
    AuthModule,
    DishReviewsModule,
    HealthCycleModule,
    NotificationsModule,
    OrdersModule,
    RecipesModule,
    ShoppingListModule,
    ToolboxModule,
    UploadsModule
  ],
  controllers: [
    OpenPlatformAdminController,
    OpenPlatformAgentController,
    OpenPlatformMcpController
  ],
  providers: [
    OpenApiKeyGuard,
    OpenPlatformKeyService,
    OpenPlatformQueryService,
    OpenPlatformMcpToolsService,
    OpenPlatformMcpService
  ],
  exports: [
    OpenPlatformKeyService
  ]
})
export class OpenPlatformModule {}
