import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { JwtTokenService } from '../jwt-token.service'
import { AuthenticatedRequest } from '../types/authenticated-request'

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor (
    private readonly jwtTokenService: JwtTokenService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate (context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = this.extractBearerToken(request.headers.authorization)
    const payload = this.jwtTokenService.verifyAccessToken(token)
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub }
    })

    if (!user || user.wechatOpenid !== payload.openid) {
      throw new UnauthorizedException('Invalid access token.')
    }

    request.currentUser = {
      id: user.id,
      wechatOpenid: user.wechatOpenid,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null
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
