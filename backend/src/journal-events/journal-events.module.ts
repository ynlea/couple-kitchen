import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module'
import { UploadsModule } from '../uploads/uploads.module'
import { JournalEventProjectionService } from './journal-event-projection.service'
import { JournalEventsController } from './journal-events.controller'
import { JournalEventsService } from './journal-events.service'

@Module({
  imports: [AuthModule, UploadsModule, BackgroundJobsModule],
  controllers: [JournalEventsController],
  providers: [JournalEventsService, JournalEventProjectionService],
  exports: [JournalEventsService, JournalEventProjectionService, BackgroundJobsModule]
})
export class JournalEventsModule {}
