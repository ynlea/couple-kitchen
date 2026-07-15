import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import {
  InjectThrottlerStorage,
  ThrottlerException,
  ThrottlerStorage
} from '@nestjs/throttler'
import { createHash } from 'node:crypto'
import { AuthenticatedOpenClientRequest } from '../../open-platform/types/authenticated-open-client-request'
import {
  resolveAbuseProtectionConfig,
  THROTTLE_ERROR_MESSAGE,
  THROTTLER_NAME
} from './throttling.constants'

/**
 * Per-key rate limit that runs after OpenApiKeyGuard.
 * Unauthenticated requests never reach this guard, so forged keys cannot
 * pollute verified key buckets.
 */
@Injectable()
export class OpenApiThrottlerGuard implements CanActivate {
  constructor (
    @InjectThrottlerStorage() private readonly storageService: ThrottlerStorage
  ) {}

  async canActivate (context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedOpenClientRequest>()
    const keyId = request.currentOpenClient?.keyId

    // OpenApiKeyGuard should have rejected unauthenticated calls already.
    if (!keyId) {
      return true
    }

    const config = resolveAbuseProtectionConfig().openapi
    const tracker = `openapi:${keyId}`
    const storageKey = createHash('sha256')
      .update(`${THROTTLER_NAME.OPENAPI}:${tracker}`)
      .digest('hex')

    const { isBlocked } = await this.storageService.increment(
      storageKey,
      config.ttl,
      config.limit,
      config.ttl,
      THROTTLER_NAME.OPENAPI
    )

    if (isBlocked) {
      throw new ThrottlerException(THROTTLE_ERROR_MESSAGE)
    }

    return true
  }
}
