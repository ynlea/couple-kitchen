import { Module } from '@nestjs/common'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { ToolboxModule } from '../toolbox/toolbox.module'
import { ReminderFireWorker } from './reminder-fire.worker'
import { ReminderPlannerWorker } from './reminder-planner.worker'
import { ReminderQueues } from './reminder-queues'
import { ReminderReconcileWorker } from './reminder-reconcile.worker'
import { ReminderSchedulerService } from './reminder-scheduler.service'

@Module({
  imports: [NotificationsModule, HealthCycleModule, JournalEventsModule, ToolboxModule],
  providers: [
    ReminderQueues,
    ReminderSchedulerService,
    ReminderFireWorker,
    ReminderPlannerWorker,
    ReminderReconcileWorker
  ],
  exports: [ReminderSchedulerService, ReminderQueues]
})
export class RemindersModule {}
