import { Module } from '@nestjs/common'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { ToolboxModule } from '../toolbox/toolbox.module'
import { ReminderFireWorker } from './reminder-fire.worker'
import { ReminderPlannerWorker } from './reminder-planner.worker'
import { ReminderReconcileWorker } from './reminder-reconcile.worker'
import { ReminderSchedulingModule } from './reminder-scheduling.module'

@Module({
  imports: [ReminderSchedulingModule, NotificationsModule, HealthCycleModule, JournalEventsModule, ToolboxModule],
  providers: [
    ReminderFireWorker,
    ReminderPlannerWorker,
    ReminderReconcileWorker
  ],
  exports: [ReminderSchedulingModule]
})
export class RemindersModule {}
