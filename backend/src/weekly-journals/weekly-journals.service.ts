import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Buffer } from 'node:buffer'
import { JournalEventKind, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { addCalendarDays, getWeekStartKey, zonedDateStartToUtc } from '../common/utils/timezone-date'
import { JournalEventsService } from '../journal-events/journal-events.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  UpsertWeeklyReflectionDto,
  WeeklyJournalEventsQueryDto,
  WeeklyJournalEventsResponseDto,
  WeeklyJournalPageQueryDto
} from './dto/weekly-journal.dto'

@Injectable()
export class WeeklyJournalsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly journalEventsService: JournalEventsService
  ) {}

  async list (userId: string, query: WeeklyJournalPageQueryDto = {}) {
    const membership = await this.membership(userId)
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : null
    const limit = query.limit ?? 12
    const values = await this.prisma.weeklyJournal.findMany({
      where: { householdId: membership.householdId, ...(cursor ? { OR: [{ weekStartDate: { lt: cursor.weekStartDate } }, { weekStartDate: cursor.weekStartDate, id: { lt: cursor.id } }] } : {}) },
      orderBy: [{ weekStartDate: 'desc' }, { id: 'desc' }],
      include: { reflections: true },
      take: limit + 1
    })
    const hasMore = values.length > limit
    const items = hasMore ? values.slice(0, limit) : values
    const last = items.at(-1)
    return { items, hasMore, nextCursor: hasMore && last ? this.encodeCursor(last.weekStartDate, last.id) : null }
  }

  async get (userId: string, journalId: string) {
    const membership = await this.membership(userId)
    const value = await this.prisma.weeklyJournal.findFirst({
      where: { id: journalId, householdId: membership.householdId },
      include: { reflections: true }
    })
    if (!value) throw new NotFoundException('Weekly journal not found.')
    return value
  }

  async currentPreview (userId: string) {
    const membership = await this.membership(userId)
    const household = await this.prisma.household.findUnique({ where: { id: membership.householdId }, select: { timezone: true } })
    if (!household) throw new NotFoundException('Household not found.')
    const weekStart = getWeekStartKey(new Date(), household.timezone)
    return this.aggregate(membership.householdId, weekStart, household.timezone)
  }

  async freeze (householdId: string, weekStart: string) {
    const household = await this.prisma.household.findUnique({ where: { id: householdId }, select: { timezone: true } })
    if (!household) throw new NotFoundException('Household not found.')
    const snapshot = await this.aggregate(householdId, weekStart, household.timezone)
    return this.prisma.weeklyJournal.upsert({
      where: { householdId_weekStartDate: { householdId, weekStartDate: new Date(`${weekStart}T00:00:00.000Z`) } },
      create: {
        householdId,
        weekStartDate: new Date(`${weekStart}T00:00:00.000Z`),
        weekEndDate: new Date(`${snapshot.weekEnd}T00:00:00.000Z`),
        timezone: household.timezone,
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        eventCount: snapshot.stats.events,
        orderCount: snapshot.stats.orders,
        reviewCount: snapshot.stats.reviews,
        photoCount: snapshot.stats.photos,
        wishCount: snapshot.stats.wishes
      },
      update: {}
    })
  }

  async saveReflection (userId: string, journalId: string, dto: UpsertWeeklyReflectionDto) {
    await this.get(userId, journalId)
    return this.prisma.weeklyJournalReflection.upsert({
      where: { weeklyJournalId_userId: { weeklyJournalId: journalId, userId } },
      create: { weeklyJournalId: journalId, userId, mood: dto.mood?.trim() || null, note: dto.note?.trim() || null },
      update: { mood: dto.mood?.trim() || null, note: dto.note?.trim() || null }
    })
  }

  async currentEvents (userId: string, query: WeeklyJournalEventsQueryDto = {}): Promise<WeeklyJournalEventsResponseDto> {
    const membership = await this.membership(userId)
    const household = await this.prisma.household.findUnique({ where: { id: membership.householdId }, select: { timezone: true } })
    if (!household) throw new NotFoundException('Household not found.')
    const weekStart = getWeekStartKey(new Date(), household.timezone)
    return this.buildEventsResponse(userId, membership.householdId, {
      journalId: null,
      weekStart,
      timezone: household.timezone,
      status: 'current',
      reflections: [],
      query
    })
  }

  async journalEvents (userId: string, journalId: string, query: WeeklyJournalEventsQueryDto = {}): Promise<WeeklyJournalEventsResponseDto> {
    const journal = await this.get(userId, journalId)
    const membership = await this.membership(userId)
    const weekStart = journal.weekStartDate.toISOString().slice(0, 10)
    return this.buildEventsResponse(userId, membership.householdId, {
      journalId: journal.id,
      weekStart,
      timezone: journal.timezone,
      status: 'frozen',
      reflections: journal.reflections.map(item => ({
        id: item.id,
        userId: item.userId,
        mood: item.mood,
        note: item.note,
        updatedAt: item.updatedAt.toISOString()
      })),
      query
    })
  }

  private async buildEventsResponse (
    userId: string,
    householdId: string,
    input: {
      journalId: string | null
      weekStart: string
      timezone: string
      status: 'current' | 'frozen'
      reflections: WeeklyJournalEventsResponseDto['reflections']
      query: WeeklyJournalEventsQueryDto
    }
  ): Promise<WeeklyJournalEventsResponseDto> {
    const weekEnd = addCalendarDays(input.weekStart, 7)
    const start = zonedDateStartToUtc(input.weekStart, input.timezone)
    const end = zonedDateStartToUtc(weekEnd, input.timezone)
    const [snapshot, page] = await Promise.all([
      this.aggregate(householdId, input.weekStart, input.timezone),
      this.journalEventsService.listWindow(userId, householdId, {
        start,
        end,
        limit: input.query.limit ?? 30,
        cursor: input.query.cursor,
        order: 'asc'
      })
    ])

    return {
      journalId: input.journalId,
      weekStart: input.weekStart,
      weekEnd,
      timezone: input.timezone,
      status: input.status,
      stats: snapshot.stats,
      reflections: input.reflections,
      events: page.items,
      hasMore: page.hasMore,
      nextCursor: page.nextCursor
    }
  }

  private async aggregate (householdId: string, weekStart: string, timezone: string) {
    const weekEnd = addCalendarDays(weekStart, 7)
    const start = zonedDateStartToUtc(weekStart, timezone)
    const end = zonedDateStartToUtc(weekEnd, timezone)
    const events = await this.prisma.journalEvent.findMany({
      where: { householdId, hiddenAt: null, occurredAt: { gte: start, lt: end } },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      include: { supplements: { include: { images: true } }, reactions: true }
    })
    const photos = events.reduce((sum, event) => sum + event.supplements.reduce((count, supplement) => count + supplement.images.length, 0), 0)
    return {
      version: 1,
      weekStart,
      weekEnd,
      timezone,
      stats: {
        events: events.length,
        orders: events.filter(event => event.kind === JournalEventKind.order_completed).length,
        reviews: events.filter(event => event.kind === JournalEventKind.review_saved).length,
        wishes: events.filter(event => event.kind === JournalEventKind.wish_completed).length,
        photos,
        reactions: events.reduce((sum, event) => sum + event.reactions.length, 0)
      },
      events: events.slice(0, 20).map(event => ({ id: event.id, kind: event.kind, title: event.titleSnapshot, summary: event.summarySnapshot, occurredAt: event.occurredAt.toISOString() }))
    }
  }

  private async membership (userId: string) {
    const value = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!value) throw new NotFoundException('User does not belong to a household.')
    return value
  }

  private encodeCursor (weekStartDate: Date, id: string) { return Buffer.from(JSON.stringify({ weekStartDate: weekStartDate.toISOString(), id })).toString('base64url') }
  private decodeCursor (cursor: string) {
    try {
      const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as { weekStartDate?: unknown; id?: unknown }
      const date = typeof value.weekStartDate === 'string' ? new Date(value.weekStartDate) : null
      if (!date || Number.isNaN(date.getTime()) || typeof value.id !== 'string' || !value.id) throw new Error('invalid')
      return { weekStartDate: date, id: value.id }
    } catch { throw new BadRequestException('Invalid weekly journal cursor.') }
  }
}
