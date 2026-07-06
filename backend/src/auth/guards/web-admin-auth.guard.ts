import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { JwtTokenService } from '../jwt-token.service'
import { AuthenticatedAdminRequest } from '../types/authenticated-admin-request'

@Injectable()
export class WebAdminAuthGuard implements CanActivate {
  constructor (
    private readonly jwtTokenService: JwtTokenService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate (context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedAdminRequest>()
    const token = this.extractBearerToken(request.headers.authorization)
    const payload = this.jwtTokenService.verifyWebAdminToken(token)
    const household = await this.prisma.household.findUnique({
      where: { id: payload.householdId },
      select: { id: true }
    })

    if (!household) {
      throw new UnauthorizedException('Invalid Web admin token.')
    }

    request.currentAdmin = {
      householdId: household.id
    }

    return true
  }

  private extractBearerToken (authorization: string | string[] | undefined): string {
    const value = Array.isArray(authorization) ? authorization[0] : authorization

    if (!value) {
      throw new UnauthorizedException('Bearer token is required.')
    }

    const [scheme, token] = value.split(' ')

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Bearer token is required.')
    }

    return token
  }
}
