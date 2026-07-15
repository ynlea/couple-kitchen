import { ExecutionContext, Injectable } from '@nestjs/common'
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler'
import {
  getClientIp,
  THROTTLE_ERROR_MESSAGE,
  ThrottleTrackerRequest
} from './throttling.constants'

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected errorMessage = THROTTLE_ERROR_MESSAGE

  // Nest throttler types the request as a loose record; we narrow inside.
  protected async getTracker (req: ThrottleTrackerRequest): Promise<string> {
    const openClient = req.currentOpenClient
    if (openClient?.keyId) {
      return `openapi:${openClient.keyId}`
    }

    const userId = req.currentUser?.id ?? req.currentAdmin?.id
    if (typeof userId === 'string' && userId.length > 0) {
      return `user:${userId}`
    }

    return `ip:${getClientIp(req)}`
  }

  protected async getErrorMessage (
    _context: ExecutionContext,
    _throttlerLimitDetail: ThrottlerLimitDetail
  ): Promise<string> {
    return THROTTLE_ERROR_MESSAGE
  }
}
