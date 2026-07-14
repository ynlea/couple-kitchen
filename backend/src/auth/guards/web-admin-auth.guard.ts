import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { PlatformRole } from '@prisma/client'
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
    const payload = this.jwtTokenService.verifyWebUserToken(token)
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        avatarUrl: true,
        email: true,
        platformRole: true,
        webLoginDisabledAt: true,
        memberships: {
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: {
            householdId: true
          }
        }
      }
    })

    if (!user || user.wechatOpenid !== payload.openid) {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }

    if (user.webLoginDisabledAt) {
      throw new UnauthorizedException('该账号的 Web 登录已被禁用')
    }

    const membership = user.memberships[0]

    if (!membership) {
      throw new UnauthorizedException('当前账号尚未加入家庭，无法使用 Web 后台')
    }

    request.currentAdmin = {
      id: user.id,
      householdId: membership.householdId,
      platformRole: this.resolvePlatformRole(user.id, user.wechatOpenid, user.platformRole),
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      email: user.email
    }

    return true
  }

  private resolvePlatformRole (
    userId: string,
    wechatOpenid: string,
    platformRole: PlatformRole
  ): PlatformRole {
    if (platformRole === PlatformRole.admin) {
      return PlatformRole.admin
    }

    const whitelist = (process.env.PLATFORM_ADMIN_USER_IDS ?? '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)
    const openidWhitelist = (process.env.PLATFORM_ADMIN_OPENIDS ?? '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)

    if (whitelist.includes(userId) || openidWhitelist.includes(wechatOpenid)) {
      return PlatformRole.admin
    }

    return platformRole
  }

  private extractBearerToken (authorization: string | string[] | undefined): string {
    const value = Array.isArray(authorization) ? authorization[0] : authorization

    if (!value) {
      throw new UnauthorizedException('请先登录')
    }

    const [scheme, token] = value.split(' ')

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('请先登录')
    }

    return token
  }
}
