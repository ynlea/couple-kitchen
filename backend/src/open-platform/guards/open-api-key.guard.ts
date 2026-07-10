import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { OpenPlatformKeyService } from '../open-platform-key.service'
import { AuthenticatedOpenClientRequest } from '../types/authenticated-open-client-request'

@Injectable()
export class OpenApiKeyGuard implements CanActivate {
  constructor (private readonly openPlatformKeyService: OpenPlatformKeyService) {}

  async canActivate (context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedOpenClientRequest>()
    const token = this.extractBearerToken(request.headers.authorization)
    request.currentOpenClient = await this.openPlatformKeyService.authenticate(token)
    return true
  }

  private extractBearerToken (authorization: string | string[] | undefined): string {
    const value = Array.isArray(authorization) ? authorization[0] : authorization

    if (!value) {
      throw new UnauthorizedException('Open Platform API key is required.')
    }

    const [scheme, token] = value.split(' ')

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Open Platform API key is required.')
    }

    return token
  }
}

