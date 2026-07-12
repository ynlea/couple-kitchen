import { Global, Module } from '@nestjs/common'
import { BackgroundJobRunnerService } from './background-job-runner.service'
import { BackgroundJobsService } from './background-jobs.service'

@Global()
@Module({
  providers: [BackgroundJobsService, BackgroundJobRunnerService],
  exports: [BackgroundJobsService, BackgroundJobRunnerService]
})
export class BackgroundJobsModule {}
