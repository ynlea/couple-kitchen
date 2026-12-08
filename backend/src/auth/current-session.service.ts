import { randomInt } from 'node:crypto'
import { ConflictException, Injectable, Optional, UnauthorizedException } from '@nestjs/common'
import { HouseholdRole, Prisma } from '@prisma/client'
import { FeatureFlagsService } from '../feature-flags/feature-flags.service'
import { PrismaService } from '../prisma/prisma.service'
import { SessionSummaryDto } from './dto/auth-session-response.dto'
import { resolvePlatformRole } from './platform-role'

const DEFAULT_INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const DEFAULT_INVITE_CODE_LENGTH = 6

@Injectable()
export class CurrentSessionService {
  constructor (
    private readonly prisma: PrismaService,
    @Optional() private readonly featureFlagsService?: FeatureFlagsService
  ) {}

  async getSessionForUserId (userId: string): Promise<SessionSummaryDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          orderBy: { createdAt: 'asc' },
          include: { household: true }
        }
      }
    })

    if (!user) {
      throw new UnauthorizedException('Authenticated user no longer exists.')
    }

    let membership = user.memberships[0]
    const sharingEnabled = this.featureFlagsService
      ? await this.featureFlagsService.isSharingEnabled()
      : true

    // 共享与分享开关关闭时，未加入空间的新账号自动初始化个人默认空间，跳过建家与邀请码引导页
    if (!membership && !sharingEnabled) {
      membership = await this.ensureDefaultPersonalHousehold(user.id)
    }

    return {
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
        platformRole: resolvePlatformRole(user.id, user.wechatOpenid, user.platformRole)
      },
      household: membership
        ? {
            id: membership.household.id,
            name: membership.household.name,
            role: membership.role,
            inviteCode: membership.household.inviteCode
          }
        : null,
      ...(this.featureFlagsService ? { features: { sharingEnabled } } : {})
    }
  }

  async getCurrentHouseholdForUserId (userId: string): Promise<SessionSummaryDto['household']> {
    const session = await this.getSessionForUserId(userId)
    return session.household
  }

  async getMembershipCountForUserId (userId: string): Promise<number> {
    return this.prisma.householdMember.count({
      where: { userId }
    })
  }

  async getCurrentMembershipForUserId (userId: string): Promise<{
    householdId: string
    role: HouseholdRole
  } | null> {
    const membership = await this.prisma.householdMember.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        householdId: true,
        role: true
      }
    })

    return membership
  }

  private async ensureDefaultPersonalHousehold (userId: string) {
    return this.prisma.$transaction(async tx => {
      const existing = await tx.householdMember.findFirst({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: { household: true }
      })
      if (existing) return existing

      const inviteCode = await this.generateUniqueInviteCode(tx)
      const household = await tx.household.create({
        data: {
          name: '我的菜单空间',
          inviteCode
        }
      })

      return tx.householdMember.create({
        data: {
          householdId: household.id,
          userId,
          role: HouseholdRole.owner
        },
        include: { household: true }
      })
    })
  }

  private async generateUniqueInviteCode (tx: Prisma.TransactionClient): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      let code = ''
      for (let idx = 0; idx < DEFAULT_INVITE_CODE_LENGTH; idx += 1) {
        code += DEFAULT_INVITE_CODE_ALPHABET[randomInt(DEFAULT_INVITE_CODE_ALPHABET.length)]
      }
      const collision = await tx.household.findUnique({
        where: { inviteCode: code },
        select: { id: true }
      })
      if (!collision) return code
    }
    throw new ConflictException('Could not generate a unique invite code.')
  }
}
