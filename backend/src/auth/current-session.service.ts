import { Injectable, UnauthorizedException } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { SessionSummaryDto } from './dto/auth-session-response.dto'
import { resolvePlatformRole } from './platform-role'

@Injectable()
export class CurrentSessionService {
  constructor (private readonly prisma: PrismaService) {}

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

    const membership = user.memberships[0]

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
        : null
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
}
