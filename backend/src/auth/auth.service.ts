import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CurrentSessionService } from './current-session.service'
import { AuthSessionResponseDto } from './dto/auth-session-response.dto'
import { WechatLoginDto } from './dto/wechat-login.dto'
import { JwtTokenService } from './jwt-token.service'
import { WechatAuthClientService } from './wechat-auth-client.service'

@Injectable()
export class AuthService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly wechatAuthClient: WechatAuthClientService
  ) {}

  async login (dto: WechatLoginDto): Promise<AuthSessionResponseDto> {
    const wechatOpenid = await this.resolveWechatOpenid(dto)
    const user = await this.prisma.user.upsert({
      where: { wechatOpenid },
      update: {
        nickname: dto.nickname,
        avatarUrl: dto.avatarUrl
      },
      create: {
        wechatOpenid,
        nickname: dto.nickname,
        avatarUrl: dto.avatarUrl
      }
    })

    const session = await this.currentSessionService.getSessionForUserId(user.id)
    return {
      accessToken: this.jwtTokenService.signAccessToken({
        sub: user.id,
        openid: user.wechatOpenid
      }),
      ...session
    }
  }

  private async resolveWechatOpenid (dto: WechatLoginDto): Promise<string> {
    const mockOpenid = this.resolveMockOpenid(dto)

    if (mockOpenid) {
      return mockOpenid
    }

    if (!dto.code) {
      throw new BadRequestException('WeChat login code is required.')
    }

    return this.wechatAuthClient.exchangeCodeForOpenid(dto.code)
  }

  private resolveMockOpenid (dto: WechatLoginDto): string | null {
    if (process.env.AUTH_MOCK_LOGIN_ENABLED !== 'true') {
      return null
    }

    const explicitOpenid = dto.mockOpenid?.trim()

    if (explicitOpenid) {
      return explicitOpenid
    }

    if (dto.code?.startsWith('mock:')) {
      const openid = dto.code.slice('mock:'.length).trim()
      return openid.length > 0 ? openid : null
    }

    return null
  }
}
