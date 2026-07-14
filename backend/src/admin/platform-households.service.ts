import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  PlatformHouseholdDetailDto,
  PlatformHouseholdItemDto,
  PlatformHouseholdsListResponseDto,
  PlatformHouseholdsQueryDto
} from './dto/platform-households.dto'

@Injectable()
export class PlatformHouseholdsService {
  constructor (private readonly prisma: PrismaService) {}

  async listHouseholds (
    query: PlatformHouseholdsQueryDto
  ): Promise<PlatformHouseholdsListResponseDto> {
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const keyword = query.query?.trim()
    const where = this.buildWhere(keyword)

    const [total, households] = await Promise.all([
      this.prisma.household.count({ where }),
      this.prisma.household.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          inviteCode: true,
          timezone: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              members: true
            }
          }
        }
      })
    ])

    return {
      items: households.map(household => this.toItem(household)),
      total,
      page,
      pageSize
    }
  }

  async getHousehold (householdId: string): Promise<PlatformHouseholdDetailDto> {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: {
        id: true,
        name: true,
        inviteCode: true,
        timezone: true,
        createdAt: true,
        updatedAt: true,
        members: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                nickname: true,
                email: true
              }
            }
          }
        },
        _count: {
          select: {
            members: true,
            orders: true
          }
        }
      }
    })

    if (!household) {
      throw new NotFoundException('家庭不存在')
    }

    return {
      ...this.toItem(household),
      members: household.members.map(member => ({
        userId: member.user.id,
        nickname: member.user.nickname,
        email: member.user.email,
        role: member.role,
        joinedAt: member.createdAt.toISOString()
      })),
      orderCount: household._count.orders
    }
  }

  private buildWhere (keyword?: string): Prisma.HouseholdWhereInput {
    if (!keyword) {
      return {}
    }

    return {
      OR: [
        { name: { contains: keyword, mode: 'insensitive' } },
        { inviteCode: { contains: keyword, mode: 'insensitive' } },
        { id: keyword }
      ]
    }
  }

  private toItem (household: {
    id: string
    name: string | null
    inviteCode: string
    timezone: string
    createdAt: Date
    updatedAt: Date
    _count: { members: number }
  }): PlatformHouseholdItemDto {
    return {
      id: household.id,
      name: household.name,
      inviteCode: household.inviteCode,
      timezone: household.timezone,
      memberCount: household._count.members,
      createdAt: household.createdAt.toISOString(),
      updatedAt: household.updatedAt.toISOString()
    }
  }
}
