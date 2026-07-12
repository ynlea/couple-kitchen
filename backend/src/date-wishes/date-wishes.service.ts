import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { DateWishStatus, JournalEventSourceType } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { JournalEventProjectionService } from '../journal-events/journal-event-projection.service'
import { PrismaService } from '../prisma/prisma.service'
import { CreateDateWishDto, DateWishQueryDto, ReorderDateWishesDto, UpdateDateWishDto } from './dto/date-wish.dto'

@Injectable()
export class DateWishesService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly projector: JournalEventProjectionService
  ) {}

  async list (userId: string, query: DateWishQueryDto) {
    const membership = await this.membership(userId)
    const search = query.search?.trim()
    return this.prisma.dateWish.findMany({
      where: {
        householdId: membership.householdId,
        archivedAt: null,
        status: query.status,
        ...(search ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { description: { contains: search, mode: 'insensitive' } }] } : {})
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }]
    })
  }

  async create (userId: string, dto: CreateDateWishDto) {
    const membership = await this.membership(userId)
    const last = await this.prisma.dateWish.aggregate({
      where: { householdId: membership.householdId, archivedAt: null },
      _max: { sortOrder: true }
    })
    return this.prisma.dateWish.create({
      data: {
        householdId: membership.householdId,
        createdByUserId: userId,
        lastUpdatedByUserId: userId,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
        ...this.content(dto)
      }
    })
  }

  async update (userId: string, wishId: string, dto: UpdateDateWishDto) {
    const membership = await this.membership(userId)
    const current = await this.scoped(membership.householdId, wishId)
    if (dto.status === DateWishStatus.completed && current.status !== DateWishStatus.completed) {
      return this.complete(userId, wishId, dto.version)
    }
    const result = await this.prisma.dateWish.updateMany({
      where: { id: wishId, householdId: membership.householdId, version: dto.version, archivedAt: null },
      data: {
        ...this.content(dto),
        status: dto.status,
        lastUpdatedByUserId: userId,
        version: { increment: 1 }
      }
    })
    if (result.count !== 1) throw new ConflictException('Date wish changed. Reload and retry.')
    return this.scoped(membership.householdId, wishId)
  }

  async complete (userId: string, wishId: string, version: number) {
    const membership = await this.membership(userId)
    return this.prisma.$transaction(async tx => {
      const updated = await tx.dateWish.updateMany({
        where: { id: wishId, householdId: membership.householdId, version, archivedAt: null, status: { in: [DateWishStatus.idea, DateWishStatus.planned] } },
        data: { status: DateWishStatus.completed, completedAt: new Date(), lastUpdatedByUserId: userId, version: { increment: 1 } }
      })
      if (updated.count !== 1) throw new ConflictException('Date wish cannot be completed from its current state.')
      const wish = await tx.dateWish.findUniqueOrThrow({ where: { id: wishId } })
      await this.projector.projectCompletedWish(tx, wish)
      return wish
    })
  }

  async reopen (userId: string, wishId: string, version: number) {
    const membership = await this.membership(userId)
    return this.prisma.$transaction(async tx => {
      const updated = await tx.dateWish.updateMany({
        where: { id: wishId, householdId: membership.householdId, version, status: DateWishStatus.completed, archivedAt: null },
        data: { status: DateWishStatus.planned, completedAt: null, lastUpdatedByUserId: userId, version: { increment: 1 } }
      })
      if (updated.count !== 1) throw new ConflictException('Date wish cannot be reopened from its current state.')
      await this.projector.hideSource(tx, membership.householdId, JournalEventSourceType.wish, wishId)
      return tx.dateWish.findUniqueOrThrow({ where: { id: wishId } })
    })
  }

  async reorder (userId: string, dto: ReorderDateWishesDto) {
    const membership = await this.membership(userId)
    if (new Set(dto.items.map(item => item.id)).size !== dto.items.length) throw new ConflictException('Duplicate date wish IDs.')
    await this.prisma.$transaction(async tx => {
      const existing = await tx.dateWish.findMany({
        where: { householdId: membership.householdId, archivedAt: null, id: { in: dto.items.map(item => item.id) } },
        select: { id: true, version: true }
      })
      if (existing.length !== dto.items.length) throw new NotFoundException('Date wish not found.')
      const versions = new Map(existing.map(item => [item.id, item.version]))
      if (dto.items.some(item => versions.get(item.id) !== item.version)) throw new ConflictException('Date wish changed. Reload and retry.')
      await Promise.all(dto.items.map((item, sortOrder) => tx.dateWish.update({
        where: { id: item.id },
        data: { sortOrder, version: { increment: 1 }, lastUpdatedByUserId: userId }
      })))
    })
    return this.list(userId, {})
  }

  async remove (userId: string, wishId: string, version: number) {
    const membership = await this.membership(userId)
    const result = await this.prisma.dateWish.updateMany({
      where: { id: wishId, householdId: membership.householdId, version, archivedAt: null },
      data: { status: DateWishStatus.archived, archivedAt: new Date(), lastUpdatedByUserId: userId, version: { increment: 1 } }
    })
    if (result.count !== 1) throw new ConflictException('Date wish changed. Reload and retry.')
  }

  private content (dto: CreateDateWishDto) {
    const title = dto.title.trim()
    const category = dto.category.trim()
    if (!title || !category) throw new BadRequestException('Title and category are required.')
    return {
      title,
      description: this.optional(dto.description),
      category,
      budgetLevel: this.optional(dto.budgetLevel),
      timeFrame: this.optional(dto.timeFrame)
    }
  }

  private optional (value: string | null | undefined) { return value?.trim() || null }
  private async membership (userId: string) {
    const value = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!value) throw new NotFoundException('User does not belong to a household.')
    return value
  }
  private async scoped (householdId: string, wishId: string) {
    const value = await this.prisma.dateWish.findFirst({ where: { id: wishId, householdId, archivedAt: null } })
    if (!value) throw new NotFoundException('Date wish not found.')
    return value
  }
}
