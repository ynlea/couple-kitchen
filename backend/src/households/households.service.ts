import { randomInt } from 'node:crypto'
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { HouseholdSummaryDto } from '../auth/dto/auth-session-response.dto'
import { PrismaService } from '../prisma/prisma.service'
import { CreateHouseholdDto } from './dto/create-household.dto'
import { JoinHouseholdDto } from './dto/join-household.dto'

const INVITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const INVITE_CODE_LENGTH = 6

@Injectable()
export class HouseholdsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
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

  async refreshInviteCode (userId: string): Promise<HouseholdSummaryDto> {
    const currentMembership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!currentMembership) {
      throw new NotFoundException('User does not belong to a household.')
    }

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
