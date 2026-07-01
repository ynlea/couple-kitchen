import { Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module'
import { HealthModule } from './health/health.module'
import { HouseholdsModule } from './households/households.module'
import { PrismaModule } from './prisma/prisma.module'

@Module({
  imports: [
    AuthModule,
    HealthModule,
    HouseholdsModule,
    PrismaModule
  ]
})
export class AppModule {}
