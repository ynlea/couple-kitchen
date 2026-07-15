import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException
} from '@nestjs/common'
import { PlatformRole, WebLoginTicketStatus } from '@prisma/client'
import { randomBytes } from 'node:crypto'
import { JwtTokenService } from '../auth/jwt-token.service'
import { PasswordService } from '../auth/password.service'
import { AttemptStore } from '../common/throttling/attempt.store'
import {
  LOGIN_LOCK_ERROR_MESSAGE,
  resolveAbuseProtectionConfig
} from '../common/throttling/throttling.constants'
import { PrismaService } from '../prisma/prisma.service'
import {
  AdminEmailLoginDto,
  AdminMockLoginDto,
  AdminSessionMeResponseDto,
  AdminSessionResponseDto,
  ConfirmLoginTicketResponseDto,
  CreateLoginTicketResponseDto,
  LoginTicketStatusResponseDto,
  PlatformOverviewResponseDto
} from './dto/admin-auth.dto'

const LOGIN_TICKET_TTL_MS = 3 * 60 * 1000
const RECENT_WINDOW_DAYS = 7

@Injectable()
export class AdminAuthService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly passwordService: PasswordService,
    private readonly attemptStore: AttemptStore
  ) {}

  async loginWithEmail (dto: AdminEmailLoginDto): Promise<AdminSessionResponseDto> {
    const email = dto.email.trim().toLowerCase()
    const attemptKey = this.loginAttemptKey(email)
    this.assertLoginNotLocked(attemptKey)

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        avatarUrl: true,
        email: true,
        passwordHash: true,
        platformRole: true,
        webLoginDisabledAt: true
      }
    })

    if (!user || !this.passwordService.verifyPassword(dto.password, user.passwordHash)) {
      this.recordLoginFailure(attemptKey)
      throw new UnauthorizedException('邮箱或密码不正确')
    }

    this.attemptStore.clear(attemptKey)
    this.assertWebLoginAllowed(user.webLoginDisabledAt)

    return this.issueWebSession(user)
  }

  async mockLogin (dto: AdminMockLoginDto): Promise<AdminSessionResponseDto> {
    if (process.env.AUTH_MOCK_LOGIN_ENABLED !== 'true') {
      throw new BadRequestException('Mock 登录未开启')
    }

    const openid = this.resolveMockOpenid(dto)
    if (!openid) {
      throw new BadRequestException('请提供 mockOpenid 或 mock:code')
    }

    const user = await this.prisma.user.upsert({
      where: { wechatOpenid: openid },
      update: {
        nickname: dto.nickname,
        avatarUrl: dto.avatarUrl
      },
      create: {
        wechatOpenid: openid,
        nickname: dto.nickname ?? 'Mock Web User',
        avatarUrl: dto.avatarUrl
      },
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        avatarUrl: true,
        email: true,
        platformRole: true,
        webLoginDisabledAt: true
      }
    })

    this.assertWebLoginAllowed(user.webLoginDisabledAt)

    return this.issueWebSession(user)
  }

  async getSession (userId: string): Promise<AdminSessionMeResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        avatarUrl: true,
        email: true,
        platformRole: true,
        webLoginDisabledAt: true
      }
    })

    if (!user) {
      throw new UnauthorizedException('登录已失效，请重新登录')
    }

    this.assertWebLoginAllowed(user.webLoginDisabledAt)

    const membership = await this.requireMembership(user.id)
    return {
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        email: user.email
      },
      household: membership.household,
      platformRole: this.resolvePlatformRole(user.id, user.wechatOpenid, user.platformRole)
    }
  }

  async createLoginTicket (): Promise<CreateLoginTicketResponseDto> {
    const ticketId = randomBytes(24).toString('base64url')
    const expiresAt = new Date(Date.now() + LOGIN_TICKET_TTL_MS)
    await this.prisma.webLoginTicket.create({
      data: {
        id: ticketId,
        expiresAt
      }
    })

    return {
      ticketId,
      expiresAt: expiresAt.toISOString(),
      qrPayload: `web-login:${ticketId}`
    }
  }

  async getLoginTicketStatus (ticketId: string): Promise<LoginTicketStatusResponseDto> {
    const ticket = await this.prisma.webLoginTicket.findUnique({
      where: { id: ticketId }
    })

    if (!ticket) {
      throw new NotFoundException('登录票据不存在')
    }

    if (ticket.status === WebLoginTicketStatus.pending && ticket.expiresAt.getTime() <= Date.now()) {
      await this.prisma.webLoginTicket.update({
        where: { id: ticket.id },
        data: { status: WebLoginTicketStatus.expired }
      })
      return {
        ticketId: ticket.id,
        status: 'expired',
        expiresAt: ticket.expiresAt.toISOString()
      }
    }

    if (ticket.status === WebLoginTicketStatus.confirmed && ticket.accessToken) {
      await this.prisma.webLoginTicket.update({
        where: { id: ticket.id },
        data: {
          status: WebLoginTicketStatus.consumed,
          consumedAt: new Date(),
          accessToken: null
        }
      })

      const user = ticket.confirmedByUserId
        ? await this.prisma.user.findUnique({
          where: { id: ticket.confirmedByUserId },
          select: {
            id: true,
            wechatOpenid: true,
            nickname: true,
            avatarUrl: true,
            email: true,
            platformRole: true
          }
        })
        : null

      if (!user) {
        return {
          ticketId: ticket.id,
          status: 'expired',
          expiresAt: ticket.expiresAt.toISOString()
        }
      }

      const membership = await this.requireMembership(user.id)
      return {
        ticketId: ticket.id,
        status: 'confirmed',
        accessToken: ticket.accessToken,
        user: {
          id: user.id,
          nickname: user.nickname,
          avatarUrl: user.avatarUrl,
          email: user.email
        },
        household: membership.household,
        platformRole: this.resolvePlatformRole(user.id, user.wechatOpenid, user.platformRole),
        expiresAt: ticket.expiresAt.toISOString()
      }
    }

    return {
      ticketId: ticket.id,
      status: ticket.status,
      rejectReason: ticket.rejectReason,
      expiresAt: ticket.expiresAt.toISOString()
    }
  }

  async confirmLoginTicket (ticketId: string, userId: string): Promise<ConfirmLoginTicketResponseDto> {
    const ticket = await this.prisma.webLoginTicket.findUnique({
      where: { id: ticketId }
    })

    if (!ticket) {
      throw new NotFoundException('登录票据不存在')
    }

    if (ticket.status !== WebLoginTicketStatus.pending) {
      throw new BadRequestException('登录票据已失效')
    }

    if (ticket.expiresAt.getTime() <= Date.now()) {
      await this.prisma.webLoginTicket.update({
        where: { id: ticket.id },
        data: { status: WebLoginTicketStatus.expired }
      })
      throw new BadRequestException('登录票据已过期')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        avatarUrl: true,
        email: true,
        platformRole: true,
        webLoginDisabledAt: true
      }
    })

    if (!user) {
      throw new UnauthorizedException('用户不存在或已失效')
    }

    if (user.webLoginDisabledAt) {
      await this.prisma.webLoginTicket.update({
        where: { id: ticket.id },
        data: {
          status: WebLoginTicketStatus.rejected,
          rejectReason: '该账号的 Web 登录已被禁用',
          confirmedByUserId: user.id,
          confirmedAt: new Date()
        }
      })
      throw new ForbiddenException('该账号的 Web 登录已被禁用')
    }

    const membership = await this.prisma.householdMember.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      include: {
        household: {
          select: {
            id: true,
            name: true,
            inviteCode: true
          }
        }
      }
    })

    if (!membership) {
      await this.prisma.webLoginTicket.update({
        where: { id: ticket.id },
        data: {
          status: WebLoginTicketStatus.rejected,
          rejectReason: '当前账号尚未加入家庭',
          confirmedByUserId: user.id,
          confirmedAt: new Date()
        }
      })
      throw new ForbiddenException('请先在小程序加入家庭后再确认 Web 登录')
    }

    const accessToken = this.jwtTokenService.signWebUserToken({
      sub: user.id,
      openid: user.wechatOpenid
    })

    await this.prisma.webLoginTicket.update({
      where: { id: ticket.id },
      data: {
        status: WebLoginTicketStatus.confirmed,
        confirmedByUserId: user.id,
        confirmedAt: new Date(),
        accessToken
      }
    })

    return {
      ticketId: ticket.id,
      status: 'confirmed'
    }
  }

  async getPlatformOverview (): Promise<PlatformOverviewResponseDto> {
    const since = new Date(Date.now() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000)
    const [
      userCount,
      householdCount,
      membershipCount,
      recentUsers,
      recentHouseholds,
      boundEmailUserCount,
      dbAdminCount,
      recentOrderCount,
      recentActiveHouseholdGroups
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.household.count(),
      this.prisma.householdMember.count(),
      this.prisma.user.count({ where: { createdAt: { gte: since } } }),
      this.prisma.household.count({ where: { createdAt: { gte: since } } }),
      this.prisma.user.count({ where: { email: { not: null } } }),
      this.prisma.user.count({ where: { platformRole: PlatformRole.admin } }),
      this.prisma.order.count({ where: { createdAt: { gte: since } } }),
      this.prisma.order.groupBy({
        by: ['householdId'],
        where: { createdAt: { gte: since } }
      })
    ])

    return {
      userCount,
      householdCount,
      membershipCount,
      recentUsers,
      recentHouseholds,
      boundEmailUserCount,
      dbAdminCount,
      recentOrderCount,
      recentActiveHouseholdCount: recentActiveHouseholdGroups.length,
      windowDays: RECENT_WINDOW_DAYS
    }
  }

  private async issueWebSession (user: {
    id: string
    wechatOpenid: string
    nickname: string | null
    avatarUrl: string | null
    email: string | null
    platformRole: PlatformRole
  }): Promise<AdminSessionResponseDto> {
    const membership = await this.requireMembership(user.id)
    return {
      accessToken: this.jwtTokenService.signWebUserToken({
        sub: user.id,
        openid: user.wechatOpenid
      }),
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        email: user.email
      },
      household: membership.household,
      platformRole: this.resolvePlatformRole(user.id, user.wechatOpenid, user.platformRole)
    }
  }

  private assertWebLoginAllowed (webLoginDisabledAt: Date | null | undefined): void {
    if (webLoginDisabledAt) {
      throw new UnauthorizedException('该账号的 Web 登录已被禁用')
    }
  }

  private async requireMembership (userId: string) {
    const membership = await this.prisma.householdMember.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: {
        household: {
          select: {
            id: true,
            name: true,
            inviteCode: true
          }
        }
      }
    })

    if (!membership) {
      throw new ForbiddenException('请先在小程序加入家庭后再使用 Web 后台')
    }

    return {
      role: membership.role,
      household: {
        id: membership.household.id,
        name: membership.household.name,
        inviteCode: membership.household.inviteCode,
        role: membership.role
      }
    }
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

  private resolveMockOpenid (dto: AdminMockLoginDto): string | null {
    const explicit = dto.mockOpenid?.trim()
    if (explicit) {
      return explicit
    }

    if (dto.code?.startsWith('mock:')) {
      const openid = dto.code.slice('mock:'.length).trim()
      return openid.length > 0 ? openid : null
    }

    return null
  }

  private loginAttemptKey (email: string): string {
    return `login-fail:${email}`
  }

  private assertLoginNotLocked (attemptKey: string): void {
    if (this.attemptStore.isLocked(attemptKey)) {
      throw new HttpException(LOGIN_LOCK_ERROR_MESSAGE, HttpStatus.TOO_MANY_REQUESTS)
    }
  }

  private recordLoginFailure (attemptKey: string): void {
    const config = resolveAbuseProtectionConfig().login
    const result = this.attemptStore.recordFailure(
      attemptKey,
      config.maxFailures,
      config.lockTtlMs,
      config.lockTtlMs
    )

    if (result.locked) {
      throw new HttpException(LOGIN_LOCK_ERROR_MESSAGE, HttpStatus.TOO_MANY_REQUESTS)
    }
  }
}
