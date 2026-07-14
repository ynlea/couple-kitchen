import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { PlatformRole, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  PlatformUserItemDto,
  PlatformUsersListResponseDto,
  PlatformUsersQueryDto,
  SetPlatformRoleResponseDto
} from './dto/platform-users.dto'

const AUDIT_GRANT = 'grant_platform_admin'
const AUDIT_REVOKE = 'revoke_platform_admin'

@Injectable()
export class PlatformUsersService {
  constructor (private readonly prisma: PrismaService) {}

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
        select: {
          id: true,
          wechatOpenid: true,
          nickname: true,
          email: true,
          platformRole: true,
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
        }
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
      select: {
        id: true,
        wechatOpenid: true,
        nickname: true,
        email: true,
        platformRole: true,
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
      }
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
        select: {
          id: true,
          wechatOpenid: true,
          nickname: true,
          email: true,
          platformRole: true,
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
        }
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

  private toItem (user: {
    id: string
    wechatOpenid: string
    nickname: string | null
    email: string | null
    platformRole: PlatformRole
    createdAt: Date
    memberships: Array<{ household: { id: string; name: string | null } }>
  }): PlatformUserItemDto {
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
