import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { AuthenticatedOpenClientRequest } from '../types/authenticated-open-client-request'

export const CurrentOpenClient = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<AuthenticatedOpenClientRequest>()
    return request.currentOpenClient
  }
)

