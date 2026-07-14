import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  PlatformAuditListResponseDto,
  PlatformAuditLogItemDto,
  PlatformAuditQueryDto
} from './dto/platform-audit.dto'

const auditUserSelect = {
  id: true,
  nickname: true,
  email: true
} satisfies Prisma.UserSelect

type AuditUserRecord = {
  id: string
  nickname: string | null
  email: string | null
}

type AuditLogRecord = {
  id: string
  createdAt: Date
  action: string
  fromValue: string | null
  toValue: string | null
  ip: string | null
  userAgent: string | null
  actorUser: AuditUserRecord
  targetUser: AuditUserRecord | null
}

@Injectable()
export class PlatformAuditService {
  constructor (private readonly prisma: PrismaService) {}

  async listLogs (
    query: PlatformAuditQueryDto
  ): Promise<PlatformAuditListResponseDto> {
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const where = this.buildWhere(query)

    const [total, logs] = await Promise.all([
      this.prisma.platformAdminAuditLog.count({ where }),
      this.prisma.platformAdminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          createdAt: true,
          action: true,
          fromValue: true,
          toValue: true,
          ip: true,
          userAgent: true,
          actorUser: { select: auditUserSelect },
          targetUser: { select: auditUserSelect }
        }
      })
    ])

    return {
      items: (logs as AuditLogRecord[]).map(log => this.toItem(log)),
      total,
      page,
      pageSize
    }
  }

  private buildWhere (query: PlatformAuditQueryDto): Prisma.PlatformAdminAuditLogWhereInput {
    const where: Prisma.PlatformAdminAuditLogWhereInput = {}

    if (query.actorUserId) {
      where.actorUserId = query.actorUserId
    }

    if (query.targetUserId) {
      where.targetUserId = query.targetUserId
    }

    if (query.action) {
      where.action = query.action
    }

    const createdAt: Prisma.DateTimeFilter = {}
    if (query.from) {
      createdAt.gte = new Date(query.from)
    }
    if (query.to) {
      createdAt.lte = new Date(query.to)
    }
    if (createdAt.gte || createdAt.lte) {
      where.createdAt = createdAt
    }

    return where
  }

  private toItem (log: AuditLogRecord): PlatformAuditLogItemDto {
    return {
      id: log.id,
      createdAt: log.createdAt.toISOString(),
      action: log.action,
      fromValue: log.fromValue,
      toValue: log.toValue,
      ip: log.ip,
      userAgent: log.userAgent,
      actor: {
        id: log.actorUser.id,
        nickname: log.actorUser.nickname,
        email: log.actorUser.email
      },
      target: log.targetUser
        ? {
            id: log.targetUser.id,
            nickname: log.targetUser.nickname,
            email: log.targetUser.email
          }
        : null
    }
  }
}