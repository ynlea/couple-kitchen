import { randomInt } from 'node:crypto'
import { ConflictException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common'
import { HouseholdRole, OrderStatus, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { HouseholdSummaryDto } from '../auth/dto/auth-session-response.dto'
import { FeatureFlagsService } from '../feature-flags/feature-flags.service'
import { PrismaService } from '../prisma/prisma.service'
import { HouseholdStorageSummaryDto } from '../uploads/dto/household-storage.dto'
import { StorageQuotaService } from '../uploads/storage-quota.service'
import { CreateHouseholdDto } from './dto/create-household.dto'
import {
  HouseholdActivityResponseDto,
  HouseholdActivityOrderDto,
  HouseholdActivityReviewDto,
  HouseholdSpaceStatsDto,
  HouseholdSpaceSummaryResponseDto
} from './dto/household-space-response.dto'
import { JoinHouseholdDto } from './dto/join-household.dto'
import { TransferHouseholdOwnershipDto } from './dto/transfer-household-ownership.dto'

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
    @Optional() private readonly storageQuotaService?: StorageQuotaService,
    @Optional() private readonly featureFlagsService?: FeatureFlagsService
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

    const [stats, storage] = await Promise.all([
      this.getHouseholdStats(currentMembership.householdId),
      this.storageQuotaService
        ? this.storageQuotaService.getHouseholdStorageSummary(currentMembership.householdId)
        : Promise.resolve(undefined)
    ])

    return {
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null
      },
      household: {
        id: household.id,
        name: household.name,
        role: currentMembership.role,
        inviteCode: household.inviteCode
      },
      members: this.toHouseholdMembers(household),
      stats,
      ...(storage ? { storage } : {})
    }
  }

  async getCurrentHouseholdStorage (userId: string): Promise<HouseholdStorageSummaryDto> {
    const currentMembership = await this.getCurrentMembershipOrThrow(userId)
    if (!this.storageQuotaService) {
      throw new NotFoundException('Storage quota service is unavailable.')
    }
    return this.storageQuotaService.getHouseholdStorageSummary(currentMembership.householdId)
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
    await this.assertInviteSharingEnabled()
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

  async dissolveHousehold (userId: string): Promise<{ dissolved: true }> {
    const result = await this.prisma.$transaction(async tx => {
      const membership = await tx.householdMember.findFirst({
        where: { userId },
        select: { id: true, householdId: true, role: true }
      })

      if (!membership) {
        throw new NotFoundException('User does not belong to a household.')
      }
      if (membership.role !== HouseholdRole.owner) {
        throw new ForbiddenException('Only the household owner can dissolve the household.')
      }

      const memberCount = await tx.householdMember.count({
        where: { householdId: membership.householdId }
      })
      if (memberCount !== 1) {
        throw new ConflictException('只有一个成员时才能解散小家，请先转让户主。')
      }

      // The relation is restrictive from uploaded objects to journal images.
      // Remove those join rows before the household cascade runs.
      await tx.journalEventSupplementImage.deleteMany({
        where: { uploadedObject: { householdId: membership.householdId } }
      })
      await tx.household.delete({
        where: { id: membership.householdId }
      })
      return { dissolved: true as const }
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable
    })

    return result
  }

  async transferOwnership (
    userId: string,
    dto: TransferHouseholdOwnershipDto
  ): Promise<HouseholdSummaryDto> {
    const targetUserId = dto.targetUserId.trim()
    const household = await this.prisma.$transaction(async tx => {
      const currentMembership = await tx.householdMember.findFirst({
        where: { userId },
        select: { id: true, householdId: true, role: true }
      })
      if (!currentMembership) {
        throw new NotFoundException('User does not belong to a household.')
      }
      if (currentMembership.role !== HouseholdRole.owner) {
        throw new ForbiddenException('Only the household owner can transfer ownership.')
      }
      if (targetUserId === userId) {
        throw new ConflictException('不能把户主转让给自己。')
      }

      const targetMembership = await tx.householdMember.findFirst({
        where: {
          householdId: currentMembership.householdId,
          userId: targetUserId,
          role: HouseholdRole.member
        },
        select: { id: true }
      })
      if (!targetMembership) {
        throw new NotFoundException('转让目标不是当前家庭成员。')
      }

      const ownerUpdate = await tx.householdMember.updateMany({
        where: {
          id: currentMembership.id,
          householdId: currentMembership.householdId,
          role: HouseholdRole.owner
        },
        data: { role: HouseholdRole.member }
      })
      if (ownerUpdate.count !== 1) {
        throw new ConflictException('家庭成员状态已变化，请刷新后重试。')
      }

      const targetUpdate = await tx.householdMember.updateMany({
        where: {
          id: targetMembership.id,
          householdId: currentMembership.householdId,
          role: HouseholdRole.member
        },
        data: { role: HouseholdRole.owner }
      })
      if (targetUpdate.count !== 1) {
        throw new ConflictException('家庭成员状态已变化，请刷新后重试。')
      }

      return tx.household.findUniqueOrThrow({
        where: { id: currentMembership.householdId }
      })
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable
    })

    return {
      id: household.id,
      name: household.name,
      role: HouseholdRole.member,
      inviteCode: household.inviteCode
    }
  }

  async refreshInviteCode (userId: string): Promise<HouseholdSummaryDto> {
    await this.assertInviteSharingEnabled()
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

  private async assertInviteSharingEnabled (): Promise<void> {
    if (this.featureFlagsService && !(await this.featureFlagsService.isSharingEnabled())) {
      throw new ForbiddenException('当前未开启空间邀请功能')
    }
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
