import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { HouseholdStorageSummaryDto } from '../uploads/dto/household-storage.dto'
import { BYTES_PER_MB } from '../uploads/storage-quota.constants'
import { StorageQuotaService } from '../uploads/storage-quota.service'
import {
  PlatformHouseholdDetailDto,
  PlatformHouseholdItemDto,
  PlatformHouseholdsListResponseDto,
  PlatformHouseholdsQueryDto,
  UpdatePlatformHouseholdStorageQuotaDto,
  UpdatePlatformHouseholdStorageQuotaResponseDto
} from './dto/platform-households.dto'

interface AuditMeta {
  ip?: string
  userAgent?: string
}

@Injectable()
export class PlatformHouseholdsService {
  constructor (
    private readonly prisma: PrismaService,
    @Optional() private readonly storageQuotaService?: StorageQuotaService
  ) {}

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

    const storageMap = this.storageQuotaService
      ? await this.storageQuotaService.getHouseholdStorageSummariesBatch(
          households.map(household => household.id)
        )
      : new Map<string, HouseholdStorageSummaryDto>()

    return {
      items: households.map(household => this.toItem(household, storageMap.get(household.id))),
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

    const storage = this.storageQuotaService
      ? await this.storageQuotaService.getHouseholdStorageSummary(household.id)
      : undefined

    return {
      ...this.toItem(household, storage),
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

  async updateHouseholdStorageQuota (
    actorUserId: string,
    householdId: string,
    dto: UpdatePlatformHouseholdStorageQuotaDto,
    meta: AuditMeta = {}
  ): Promise<UpdatePlatformHouseholdStorageQuotaResponseDto> {
    if (!this.storageQuotaService) {
      throw new BadRequestException('存储配额服务不可用')
    }

    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true, name: true }
    })

    if (!household) {
      throw new NotFoundException('家庭不存在')
    }

    const parsedExpiresAt = dto.expiresAt === undefined
      ? undefined
      : (dto.expiresAt === null ? null : new Date(dto.expiresAt))
    if (parsedExpiresAt && Number.isNaN(parsedExpiresAt.getTime())) {
      throw new BadRequestException('到期时间格式不正确')
    }

    const adjusted = await this.storageQuotaService.adjustHouseholdStorageQuota({
      householdId,
      actorUserId,
      mode: dto.mode ?? 'grant',
      tier: dto.tier,
      durationDays: dto.durationDays,
      expiresAt: parsedExpiresAt,
      bonusBytes: dto.bonusMb !== undefined ? dto.bonusMb * BYTES_PER_MB : undefined,
      note: dto.note
    })

    await this.prisma.platformAdminAuditLog.create({
      data: {
        actorUserId,
        targetUserId: null,
        action: 'update_household_storage_quota',
        fromValue: JSON.stringify({
          householdId,
          ...adjusted.fromSnapshot
        }),
        toValue: JSON.stringify({
          householdId,
          ...adjusted.toSnapshot,
          note: dto.note?.trim() || null
        }),
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null
      }
    })

    return {
      householdId,
      storage: adjusted.summary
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
  }, storage?: HouseholdStorageSummaryDto): PlatformHouseholdItemDto {
    return {
      id: household.id,
      name: household.name,
      inviteCode: household.inviteCode,
      timezone: household.timezone,
      memberCount: household._count.members,
      ...(storage ? { storage } : {}),
      createdAt: household.createdAt.toISOString(),
      updatedAt: household.updatedAt.toISOString()
    }
  }
}
