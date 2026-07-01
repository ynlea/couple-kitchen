import { Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module'
import { HealthModule } from './health/health.module'
import { HouseholdsModule } from './households/households.module'
import { MenuModule } from './menu/menu.module'
import { OrdersModule } from './orders/orders.module'
import { PrismaModule } from './prisma/prisma.module'

@Module({
  imports: [
    AuthModule,
    HealthModule,
    HouseholdsModule,
    MenuModule,
    OrdersModule,
    PrismaModule
  ]
})
export class AppModule {}
