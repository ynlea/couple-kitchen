import { Module } from '@nestjs/common'
import { ReminderQueues } from './reminder-queues'
import { ReminderSchedulerService } from './reminder-scheduler.service'

@Module({
  providers: [ReminderQueues, ReminderSchedulerService],
  exports: [ReminderQueues, ReminderSchedulerService]
})
export class ReminderSchedulingModule {}
