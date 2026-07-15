import { Global, Module } from '@nestjs/common'
import { AppThrottlerGuard } from './app-throttler.guard'
import { AttemptStore } from './attempt.store'
import { OpenApiThrottlerGuard } from './open-api-throttler.guard'

@Global()
@Module({
  providers: [
    AttemptStore,
    AppThrottlerGuard,
    OpenApiThrottlerGuard
  ],
  exports: [
    AttemptStore,
    AppThrottlerGuard,
    OpenApiThrottlerGuard
  ]
})
export class ThrottlingModule {}
