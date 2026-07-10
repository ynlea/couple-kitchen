import { Module } from '@nestjs/common'
import { AdminModule } from './admin/admin.module'
import { AuthModule } from './auth/auth.module'
import { DishReviewsModule } from './dish-reviews/dish-reviews.module'
import { HealthCycleModule } from './health-cycle/health-cycle.module'
import { HealthModule } from './health/health.module'
import { HouseholdsModule } from './households/households.module'
import { MenuModule } from './menu/menu.module'
import { OpenPlatformModule } from './open-platform/open-platform.module'
import { OrdersModule } from './orders/orders.module'
import { PrismaModule } from './prisma/prisma.module'
import { ToolboxModule } from './toolbox/toolbox.module'
import { UploadsModule } from './uploads/uploads.module'

@Module({
  imports: [
    AdminModule,
    AuthModule,
    DishReviewsModule,
    HealthCycleModule,
    HealthModule,
    HouseholdsModule,
    MenuModule,
    OpenPlatformModule,
    OrdersModule,
    PrismaModule,
    ToolboxModule,
    UploadsModule
  ]
})
export class AppModule {}
