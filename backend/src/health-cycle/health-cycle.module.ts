import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { ReminderSchedulingModule } from '../reminders/reminder-scheduling.module'
import { HealthCycleController } from './health-cycle.controller'
import { HealthCycleService } from './health-cycle.service'

@Module({
  imports: [AuthModule, ReminderSchedulingModule],
  controllers: [HealthCycleController],
  providers: [HealthCycleService],
  exports: [HealthCycleService]
})
export class HealthCycleModule {}
