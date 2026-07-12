import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module'
import { WeeklyJournalSchedulerService } from './weekly-journal-scheduler.service'
import { WeeklyJournalsController } from './weekly-journals.controller'
import { WeeklyJournalsService } from './weekly-journals.service'

@Module({
  imports: [AuthModule, BackgroundJobsModule],
  controllers: [WeeklyJournalsController],
  providers: [WeeklyJournalsService, WeeklyJournalSchedulerService]
})
export class WeeklyJournalsModule {}
