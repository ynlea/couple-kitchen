import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CurrentSessionService } from './current-session.service'
import { AuthSessionResponseDto, SessionSummaryDto } from './dto/auth-session-response.dto'
import { UpdateProfileDto } from './dto/update-profile.dto'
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

  async updateProfile (userId: string, dto: UpdateProfileDto): Promise<SessionSummaryDto> {
    const nickname = typeof dto.nickname === 'string' ? dto.nickname.trim() : undefined
    const avatarUrl = typeof dto.avatarUrl === 'string' ? dto.avatarUrl.trim() : undefined
    const data: { nickname?: string, avatarUrl?: string } = {}

    if (typeof nickname === 'string') {
      if (nickname.length < 1 || nickname.length > 64) {
        throw new BadRequestException('Nickname must be between 1 and 64 characters.')
      }
      data.nickname = nickname
    }

    if (typeof avatarUrl === 'string') {
      if (avatarUrl.length < 1 || avatarUrl.length > 512) {
        throw new BadRequestException('Avatar URL must be between 1 and 512 characters.')
      }
      data.avatarUrl = avatarUrl
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('At least one of nickname or avatarUrl is required.')
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true }
    })

    if (!existingUser) {
      throw new UnauthorizedException('Authenticated user no longer exists.')
    }

    await this.prisma.user.update({
      where: { id: userId },
      data
    })

    return this.currentSessionService.getSessionForUserId(userId)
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
