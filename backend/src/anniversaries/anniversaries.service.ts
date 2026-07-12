import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { AnniversaryRecurrence } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { calendarDayDiff, getDateKeyYear, getLocalDateKey, yearlyOccurrenceKey } from '../common/utils/timezone-date'
import { PrismaService } from '../prisma/prisma.service'
import { CreateAnniversaryDto, UpdateAnniversaryDto } from './dto/anniversary.dto'

@Injectable()
export class AnniversariesService {
  constructor (private readonly prisma: PrismaService, private readonly currentSessionService: CurrentSessionService) {}

  async list (userId: string) {
    const membership = await this.membership(userId)
    const household = await this.prisma.household.findUnique({ where: { id: membership.householdId }, select: { timezone: true } })
    if (!household) throw new NotFoundException('Household not found.')
    const today = getLocalDateKey(new Date(), household.timezone)
    const values = await this.prisma.anniversary.findMany({ where: { householdId: membership.householdId, archivedAt: null }, orderBy: [{ eventDate: 'asc' }, { id: 'asc' }] })
    return values.map(value => ({ ...value, ...this.countdown(value.eventDate.toISOString().slice(0, 10), value.recurrence, today) }))
  }

  async create (userId: string, dto: CreateAnniversaryDto) {
    const membership = await this.membership(userId)
    return this.prisma.anniversary.create({ data: { householdId: membership.householdId, createdByUserId: userId, lastUpdatedByUserId: userId, ...this.content(dto) } })
  }

  async update (userId: string, id: string, dto: UpdateAnniversaryDto) {
    const membership = await this.membership(userId)
    const result = await this.prisma.anniversary.updateMany({ where: { id, householdId: membership.householdId, version: dto.version, archivedAt: null }, data: { ...this.partialContent(dto), lastUpdatedByUserId: userId, version: { increment: 1 } } })
    if (result.count !== 1) throw new ConflictException('Anniversary changed. Reload and retry.')
    return this.prisma.anniversary.findUniqueOrThrow({ where: { id } })
  }

  async remove (userId: string, id: string, version: number) {
    const membership = await this.membership(userId)
    const result = await this.prisma.anniversary.updateMany({ where: { id, householdId: membership.householdId, version, archivedAt: null }, data: { archivedAt: new Date(), reminderEnabled: false, lastUpdatedByUserId: userId, version: { increment: 1 } } })
    if (result.count !== 1) throw new ConflictException('Anniversary changed. Reload and retry.')
  }


  private content (dto: CreateAnniversaryDto) {
    const title = dto.title.trim(); const category = dto.category.trim()
    if (!title || !category) throw new BadRequestException('Title and category are required.')
    return { title, description: dto.description?.trim() || null, category, eventDate: new Date(`${dto.eventDate}T00:00:00.000Z`), recurrence: dto.recurrence, reminderOffsets: [...new Set(dto.reminderOffsets)].sort((a, b) => b - a), reminderEnabled: dto.reminderEnabled ?? true }
  }

  private partialContent (dto: UpdateAnniversaryDto) {
    const full = dto.title !== undefined && dto.category !== undefined && dto.eventDate !== undefined && dto.recurrence !== undefined && dto.reminderOffsets !== undefined
    if (full) return this.content(dto as CreateAnniversaryDto)
    const title = dto.title?.trim(); const category = dto.category?.trim()
    if (dto.title !== undefined && !title) throw new BadRequestException('Title is required.')
    if (dto.category !== undefined && !category) throw new BadRequestException('Category is required.')
    return {
      title, description: dto.description === undefined ? undefined : dto.description?.trim() || null,
      category, eventDate: dto.eventDate ? new Date(`${dto.eventDate}T00:00:00.000Z`) : undefined,
      recurrence: dto.recurrence, reminderOffsets: dto.reminderOffsets ? [...new Set(dto.reminderOffsets)].sort((a, b) => b - a) : undefined,
      reminderEnabled: dto.reminderEnabled
    }
  }

  private countdown (eventDate: string, recurrence: AnniversaryRecurrence, today: string) {
    const daysSince = Math.max(0, calendarDayDiff(eventDate, today))
    if (recurrence === AnniversaryRecurrence.once) return { daysSince, nextOccurrenceDate: eventDate, daysUntil: calendarDayDiff(today, eventDate) }
    const year = getDateKeyYear(today); let next = yearlyOccurrenceKey(eventDate, year)
    if (calendarDayDiff(today, next) < 0) next = yearlyOccurrenceKey(eventDate, year + 1)
    return { daysSince, nextOccurrenceDate: next, daysUntil: calendarDayDiff(today, next) }
  }

  private async membership (userId: string) { const value = await this.currentSessionService.getCurrentMembershipForUserId(userId); if (!value) throw new NotFoundException('User does not belong to a household.'); return value }
}
