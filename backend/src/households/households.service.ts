import { randomInt } from 'node:crypto'
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { HouseholdRole, OrderStatus, Prisma } from '@prisma/client'
import { AdminCredentialService } from '../auth/admin-credential.service'
import { CurrentSessionService } from '../auth/current-session.service'
import { HouseholdSummaryDto } from '../auth/dto/auth-session-response.dto'
import { PrismaService } from '../prisma/prisma.service'
import { CreateHouseholdDto } from './dto/create-household.dto'
import {
  HouseholdActivityResponseDto,
  HouseholdActivityOrderDto,
  HouseholdActivityReviewDto,
  HouseholdSpaceStatsDto,
  HouseholdSpaceSummaryResponseDto
} from './dto/household-space-response.dto'
import { JoinHouseholdDto } from './dto/join-household.dto'

const INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const INVITE_CODE_LENGTH = 6
const RECENT_ACTIVITY_LIMIT = 6

type HouseholdSpaceRecord = Prisma.HouseholdGetPayload<{
  include: {
    members: {
      include: {
        user: true
      }
    }
  }
}>

type ActivityOrderRecord = Prisma.OrderGetPayload<{
  include: {
    items: true
  }
}>

type ActivityReviewRecord = Prisma.DishReviewGetPayload<{
  include: {
    orderItem: true
  }
}>

@Injectable()
export class HouseholdsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly adminCredentialService: AdminCredentialService = new AdminCredentialService()
  ) {}

  async createHousehold (userId: string, dto: CreateHouseholdDto): Promise<HouseholdSummaryDto> {
    await this.assertUserHasNoHousehold(userId)

    const household = await this.prisma.household.create({
      data: {
        name: dto.name || null,
        inviteCode: await this.generateUniqueInviteCode(),
        members: {
          create: {
            userId,
            role: HouseholdRole.owner
          }
        }
      }
    })

    return {
      id: household.id,
      name: household.name,
      role: HouseholdRole.owner,
      inviteCode: household.inviteCode
    }
  }

  getCurrentHousehold (userId: string): Promise<HouseholdSummaryDto | null> {
    return this.currentSessionService.getCurrentHouseholdForUserId(userId)
  }

  async getCurrentHouseholdSpace (userId: string): Promise<HouseholdSpaceSummaryResponseDto> {
    const currentMembership = await this.getCurrentMembershipOrThrow(userId)
    const household = await this.prisma.household.findUnique({
      where: {
        id: currentMembership.householdId
      },
      include: {
        members: {
          orderBy: {
            createdAt: 'asc'
          },
          include: {
            user: true
          }
        }
      }
    })

    if (!household) {
      throw new NotFoundException('User does not belong to a household.')
    }

    const currentMember = household.members.find(member => member.userId === userId)
    const user = currentMember?.user ?? await this.prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      throw new NotFoundException('Authenticated user was not found.')
    }

    return {
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl
      },
      household: {
        id: household.id,
        name: household.name,
        role: currentMembership.role,
        inviteCode: household.inviteCode,
        hasAdminCredential: Boolean(household.adminCredentialHash)
      },
      members: this.toHouseholdMembers(household),
      stats: await this.getHouseholdStats(currentMembership.householdId)
    }
  }

  async getCurrentHouseholdActivity (userId: string): Promise<HouseholdActivityResponseDto> {
    const currentMembership = await this.getCurrentMembershipOrThrow(userId)
    const [recentOrders, recentReviews, stats] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          householdId: currentMembership.householdId
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: RECENT_ACTIVITY_LIMIT,
        include: {
          items: {
            orderBy: {
              createdAt: 'asc'
            }
          }
        }
      }),
      this.prisma.dishReview.findMany({
        where: {
          householdId: currentMembership.householdId
        },
        orderBy: {
          updatedAt: 'desc'
        },
        take: RECENT_ACTIVITY_LIMIT,
        include: {
          orderItem: true
        }
      }),
      this.getHouseholdStats(currentMembership.householdId)
    ])

    return {
      recentOrders: recentOrders.map(order => this.toActivityOrder(order)),
      recentReviews: recentReviews.map(review => this.toActivityReview(review)),
      stats
    }
  }

  async joinHousehold (userId: string, dto: JoinHouseholdDto): Promise<HouseholdSummaryDto> {
    const household = await this.prisma.household.findUnique({
      where: { inviteCode: dto.inviteCode }
    })

    if (!household) {
      throw new NotFoundException('Invite code does not match a household.')
    }

    const currentMembership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (currentMembership && currentMembership.householdId !== household.id) {
      throw new ConflictException('User already belongs to a household.')
    }

    if (!currentMembership) {
      await this.prisma.householdMember.create({
        data: {
          householdId: household.id,
          userId,
          role: HouseholdRole.member
        }
      })
    }

    return {
      id: household.id,
      name: household.name,
      role: currentMembership?.role ?? HouseholdRole.member,
      inviteCode: household.inviteCode
    }
  }

  async leaveHousehold (userId: string): Promise<{ left: true }> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    if (membership.role === HouseholdRole.owner) {
      throw new ConflictException('Household owners must transfer ownership or dissolve the household before leaving.')
    }
    const result = await this.prisma.householdMember.deleteMany({
      where: { userId, householdId: membership.householdId, role: HouseholdRole.member }
    })
    if (result.count !== 1) throw new ConflictException('Household membership changed. Reload and retry.')
    return { left: true }
  }

  async refreshInviteCode (userId: string): Promise<HouseholdSummaryDto> {
    const currentMembership = await this.getCurrentMembershipOrThrow(userId)

    if (currentMembership.role !== HouseholdRole.owner) {
      throw new ForbiddenException('Only the household owner can refresh invite codes.')
    }

    const household = await this.prisma.household.update({
      where: { id: currentMembership.householdId },
      data: { inviteCode: await this.generateUniqueInviteCode() }
    })

    return {
      id: household.id,
      name: household.name,
      role: HouseholdRole.owner,
      inviteCode: household.inviteCode
    }
  }

  async setAdminCredential (userId: string, credential: string): Promise<{ updatedAt: string }> {
    const currentMembership = await this.getCurrentMembershipOrThrow(userId)

    if (currentMembership.role !== HouseholdRole.owner) {
      throw new ForbiddenException('Only the household owner can set Web admin credentials.')
    }

    const household = await this.prisma.household.update({
      where: { id: currentMembership.householdId },
      data: {
        adminCredentialHash: this.adminCredentialService.hashCredential(credential),
        adminCredentialUpdatedAt: new Date()
      },
      select: {
        adminCredentialUpdatedAt: true
      }
    })

    return {
      updatedAt: (household.adminCredentialUpdatedAt ?? new Date()).toISOString()
    }
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const currentMembership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!currentMembership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return currentMembership
  }

  private async getHouseholdStats (householdId: string): Promise<HouseholdSpaceStatsDto> {
    const [totalOrders, completedOrders, totalReviews, photoReviews] = await Promise.all([
      this.prisma.order.count({
        where: {
          householdId
        }
      }),
      this.prisma.order.count({
        where: {
          householdId,
          status: OrderStatus.done
        }
      }),
      this.prisma.dishReview.count({
        where: {
          householdId
        }
      }),
      this.prisma.dishReview.count({
        where: {
          householdId,
          OR: [
            {
              photoObjectKey: {
                not: null
              }
            },
            {
              photoUrl: {
                not: null
              }
            }
          ]
        }
      })
    ])

    return {
      totalOrders,
      completedOrders,
      totalReviews,
      photoReviews
    }
  }

  private toHouseholdMembers (household: HouseholdSpaceRecord) {
    return household.members.map(member => ({
      id: member.id,
      userId: member.userId,
      nickname: member.user.nickname,
      avatarUrl: member.user.avatarUrl,
      role: member.role,
      joinedAt: member.createdAt.toISOString()
    }))
  }

  private toActivityOrder (order: ActivityOrderRecord): HouseholdActivityOrderDto {
    const previewItem = order.items[0] ?? null

    return {
      id: order.id,
      mealLabel: order.mealLabel,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      submittedAt: this.formatSubmittedAt(order.createdAt),
      totalPrice: Number(order.totalPrice),
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      previewImageUrl: previewItem?.dishImageSnapshot ?? null,
      previewDishName: previewItem?.dishNameSnapshot ?? null
    }
  }

  private toActivityReview (review: ActivityReviewRecord): HouseholdActivityReviewDto {
    return {
      id: review.id,
      dishId: review.dishId,
      dishName: review.orderItem.dishNameSnapshot,
      dishImageUrl: review.orderItem.dishImageSnapshot,
      photoUrl: review.photoUrl,
      rating: review.rating,
      note: review.note,
      updatedAt: review.updatedAt.toISOString()
    }
  }

  private formatSubmittedAt (date: Date): string {
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')
    return `${hour}:${minute}`
  }

  private async assertUserHasNoHousehold (userId: string): Promise<void> {
    const membershipCount = await this.currentSessionService.getMembershipCountForUserId(userId)

    if (membershipCount > 0) {
      throw new ConflictException('User already belongs to a household.')
    }
  }

  private async generateUniqueInviteCode (): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const inviteCode = this.generateInviteCode()
      const existing = await this.prisma.household.findUnique({
        where: { inviteCode },
        select: { id: true }
      })

      if (!existing) {
        return inviteCode
      }
    }

    throw new ConflictException('Could not generate a unique invite code.')
  }

  private generateInviteCode (): string {
    let inviteCode = ''

    for (let index = 0; index < INVITE_CODE_LENGTH; index += 1) {
      inviteCode += INVITE_CODE_ALPHABET[randomInt(INVITE_CODE_ALPHABET.length)]
    }

    return inviteCode
  }
}
