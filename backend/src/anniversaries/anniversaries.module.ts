import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { HealthCycleModule } from '../health-cycle/health-cycle.module'
import { JournalEventsModule } from '../journal-events/journal-events.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { ToolboxModule } from '../toolbox/toolbox.module'
import { AnniversariesController } from './anniversaries.controller'
import { AnniversarySchedulerService } from './anniversary-scheduler.service'
import { AnniversariesService } from './anniversaries.service'

@Module({
  imports: [AuthModule, HealthCycleModule, JournalEventsModule, NotificationsModule, ToolboxModule],
  controllers: [AnniversariesController],
  providers: [AnniversariesService, AnniversarySchedulerService]
})
export class AnniversariesModule {}
