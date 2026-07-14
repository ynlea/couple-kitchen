import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { PlatformRole, Prisma } from '@prisma/client'
import { EmailAccountService } from '../auth/email-account.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  ForceUnbindEmailResponseDto,
  PlatformUserItemDto,
  PlatformUsersListResponseDto,
  PlatformUsersQueryDto,
  SetPlatformRoleResponseDto,
  SetPlatformWebLoginResponseDto,
  TriggerPasswordResetResponseDto
} from './dto/platform-users.dto'

const AUDIT_GRANT = 'grant_platform_admin'
const AUDIT_REVOKE = 'revoke_platform_admin'
const AUDIT_DISABLE_WEB_LOGIN = 'disable_web_login'
const AUDIT_ENABLE_WEB_LOGIN = 'enable_web_login'
const AUDIT_TRIGGER_PASSWORD_RESET = 'trigger_password_reset'
const AUDIT_FORCE_UNBIND_EMAIL = 'force_unbind_email'

const userItemSelect = {
  id: true,
  wechatOpenid: true,
  nickname: true,
  email: true,
  platformRole: true,
  webLoginDisabledAt: true,
  createdAt: true,
  memberships: {
    take: 1,
    select: {
      household: {
        select: {
          id: true,
          name: true
        }
      }
    }
  }
} satisfies Prisma.UserSelect

type UserItemRecord = {
  id: string
  wechatOpenid: string
  nickname: string | null
  email: string | null
  platformRole: PlatformRole
  webLoginDisabledAt: Date | null
  createdAt: Date
  memberships: Array<{ household: { id: string; name: string | null } }>
}

@Injectable()
export class PlatformUsersService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly emailAccountService: EmailAccountService
  ) {}

  async listUsers (query: PlatformUsersQueryDto): Promise<PlatformUsersListResponseDto> {
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const keyword = query.query?.trim()

    const where: Prisma.UserWhereInput = keyword
      ? {
          OR: [
            { nickname: { contains: keyword, mode: 'insensitive' } },
            { email: { contains: keyword, mode: 'insensitive' } }
          ]
        }
      : {}

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: userItemSelect
      })
    ])

    return {
      items: users.map(user => this.toItem(user)),
      total,
      page,
      pageSize
    }
  }

  async setPlatformRole (
    actorUserId: string,
    targetUserId: string,
    role: PlatformRole,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<SetPlatformRoleResponseDto> {
    if (role !== PlatformRole.admin && role !== PlatformRole.none) {
      throw new BadRequestException('不支持的平台角色')
    }

    if (role === PlatformRole.none && actorUserId === targetUserId) {
      throw new ForbiddenException('不能撤销自己的平台管理员权限')
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: userItemSelect
    })

    if (!target) {
      throw new NotFoundException('用户不存在')
    }

    if (target.platformRole === role) {
      return { user: this.toItem(target) }
    }

    const fromValue = target.platformRole
    const action = role === PlatformRole.admin ? AUDIT_GRANT : AUDIT_REVOKE

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { platformRole: role },
        select: userItemSelect
      })

      await tx.platformAdminAuditLog.create({
        data: {
          actorUserId,
          targetUserId,
          action,
          fromValue,
          toValue: role,
          ip: meta?.ip,
          userAgent: meta?.userAgent
        }
      })

      return user
    })

    return { user: this.toItem(updated) }
  }

  async setWebLogin (
    actorUserId: string,
    targetUserId: string,
    disabled: boolean,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<SetPlatformWebLoginResponseDto> {
    if (disabled && actorUserId === targetUserId) {
      throw new ForbiddenException('不能禁用自己的 Web 登录')
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: userItemSelect
    })

    if (!target) {
      throw new NotFoundException('用户不存在')
    }

    const currentlyDisabled = target.webLoginDisabledAt != null
    if (currentlyDisabled === disabled) {
      return { user: this.toItem(target) }
    }

    const nextDisabledAt = disabled ? new Date() : null
    const action = disabled ? AUDIT_DISABLE_WEB_LOGIN : AUDIT_ENABLE_WEB_LOGIN
    const fromValue = currentlyDisabled ? 'disabled' : 'enabled'
    const toValue = disabled ? 'disabled' : 'enabled'

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { webLoginDisabledAt: nextDisabledAt },
        select: userItemSelect
      })

      await tx.platformAdminAuditLog.create({
        data: {
          actorUserId,
          targetUserId,
          action,
          fromValue,
          toValue,
          ip: meta?.ip,
          userAgent: meta?.userAgent
        }
      })

      return user
    })

    return { user: this.toItem(updated) }
  }

  async triggerPasswordReset (
    actorUserId: string,
    targetUserId: string,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<TriggerPasswordResetResponseDto> {
    if (actorUserId === targetUserId) {
      throw new ForbiddenException('不能对自己触发密码重置')
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: userItemSelect
    })

    if (!target) {
      throw new NotFoundException('用户不存在')
    }

    if (!target.email) {
      throw new BadRequestException('该用户未绑定邮箱，无法发送重置邮件')
    }

    const result = await this.emailAccountService.sendResetPasswordCode(target.email)

    await this.prisma.platformAdminAuditLog.create({
      data: {
        actorUserId,
        targetUserId,
        action: AUDIT_TRIGGER_PASSWORD_RESET,
        fromValue: target.email,
        toValue: target.email,
        ip: meta?.ip,
        userAgent: meta?.userAgent
      }
    })

    return {
      ok: true,
      expiresInSeconds: result.expiresInSeconds
    }
  }

  async forceUnbindEmail (
    actorUserId: string,
    targetUserId: string,
    confirmEmail: string,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<ForceUnbindEmailResponseDto> {
    if (actorUserId === targetUserId) {
      throw new ForbiddenException('不能对自己强制解绑邮箱')
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: userItemSelect
    })

    if (!target) {
      throw new NotFoundException('用户不存在')
    }

    if (!target.email) {
      throw new BadRequestException('该用户未绑定邮箱')
    }

    const normalizedConfirm = confirmEmail.trim().toLowerCase()
    const normalizedTarget = target.email.trim().toLowerCase()
    if (!normalizedConfirm || normalizedConfirm !== normalizedTarget) {
      throw new BadRequestException('确认邮箱与目标邮箱不一致')
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: {
          email: null,
          emailVerifiedAt: null,
          passwordHash: null
        },
        select: userItemSelect
      })

      await tx.platformAdminAuditLog.create({
        data: {
          actorUserId,
          targetUserId,
          action: AUDIT_FORCE_UNBIND_EMAIL,
          fromValue: target.email,
          toValue: null,
          ip: meta?.ip,
          userAgent: meta?.userAgent
        }
      })

      return user
    })

    return { user: this.toItem(updated) }
  }

  private toItem (user: UserItemRecord): PlatformUserItemDto {
    const effectivePlatformRole = this.resolvePlatformRole(
      user.id,
      user.wechatOpenid,
      user.platformRole
    )
    const household = user.memberships[0]?.household ?? null

    return {
      id: user.id,
      nickname: user.nickname,
      email: user.email,
      platformRole: user.platformRole,
      effectivePlatformRole,
      revocable: user.platformRole === PlatformRole.admin,
      household: household
        ? { id: household.id, name: household.name }
        : null,
      webLoginDisabledAt: user.webLoginDisabledAt
        ? user.webLoginDisabledAt.toISOString()
        : null,
      createdAt: user.createdAt.toISOString()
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
}
