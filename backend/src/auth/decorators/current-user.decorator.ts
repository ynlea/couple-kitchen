import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common'
import { AuthenticatedRequest } from '../types/authenticated-request'
import { AuthenticatedUser } from '../types/authenticated-user'

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()

    if (!request.currentUser) {
      throw new UnauthorizedException('Authentication is required.')
    }

    return request.currentUser
  }
)
