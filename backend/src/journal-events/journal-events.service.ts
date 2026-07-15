import { Buffer } from 'node:buffer'
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { JournalReactionType, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import { JournalEventPageQueryDto, JournalEventPageResponseDto, JournalEventResponseDto, UpsertJournalSupplementDto } from './dto/journal-event.dto'

const REACTION_TYPES = Object.values(JournalReactionType)

type JournalEventRecord = Prisma.JournalEventGetPayload<{
  include: {
    supplements: {
      include: {
        images: {
          include: { uploadedObject: true }
        }
      }
    }
    reactions: true
  }
}>

interface JournalCursor {
  occurredAt: string
  id: string
}

@Injectable()
export class JournalEventsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly uploadsService: UploadsService
  ) {}

  async listPage (userId: string, query: JournalEventPageQueryDto): Promise<JournalEventPageResponseDto> {
    const membership = await this.getMembership(userId)
    return this.listWindow(userId, membership.householdId, {
      kind: query.kind,
      limit: query.limit ?? 20,
      cursor: query.cursor,
      order: 'desc'
    })
  }

  async listWindow (
    userId: string,
    householdId: string,
    options: {
      start?: Date
      end?: Date
      kind?: JournalEventPageQueryDto['kind']
      limit?: number
      cursor?: string
      order?: 'asc' | 'desc'
    } = {}
  ): Promise<JournalEventPageResponseDto> {
    const limit = options.limit ?? 20
    const order = options.order ?? 'desc'
    const cursor = options.cursor ? this.decodeCursor(options.cursor) : null
    const cursorDate = cursor ? new Date(cursor.occurredAt) : null
    const events = await this.prisma.journalEvent.findMany({
      where: {
        householdId,
        hiddenAt: null,
        kind: options.kind,
        ...(options.start || options.end
          ? {
              occurredAt: {
                ...(options.start ? { gte: options.start } : {}),
                ...(options.end ? { lt: options.end } : {})
              }
            }
          : {}),
        ...(cursor && cursorDate
          ? {
              OR: order === 'asc'
                ? [
                    { occurredAt: { gt: cursorDate } },
                    { occurredAt: cursorDate, id: { gt: cursor.id } }
                  ]
                : [
                    { occurredAt: { lt: cursorDate } },
                    { occurredAt: cursorDate, id: { lt: cursor.id } }
                  ]
            }
          : {})
      },
      orderBy: [{ occurredAt: order }, { id: order }],
      take: limit + 1,
      include: this.eventInclude()
    })
    const hasMore = events.length > limit
    const page = hasMore ? events.slice(0, limit) : events
    const last = page.at(-1)
    return {
      items: page.map(event => this.toResponse(event, userId)),
      nextCursor: hasMore && last ? this.encodeCursor(last.occurredAt, last.id) : null,
      hasMore
    }
  }

  async getEvent (userId: string, eventId: string) {
    const event = await this.getScopedEvent(userId, eventId)
    return this.toResponse(event, userId)
  }

  async getOnThisDay (userId: string) {
    const membership = await this.getMembership(userId)
    const household = await this.prisma.household.findUnique({
      where: { id: membership.householdId },
      select: { timezone: true }
    })
    if (!household) throw new NotFoundException('Household not found.')

    const today = this.getDateParts(new Date(), household.timezone)
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id"
      FROM "journal_events"
      WHERE "household_id" = ${membership.householdId}
        AND "hidden_at" IS NULL
        AND "occurred_at" < date_trunc('year', now() AT TIME ZONE ${household.timezone}) AT TIME ZONE ${household.timezone}
        AND EXTRACT(MONTH FROM "occurred_at" AT TIME ZONE ${household.timezone}) = ${today.month}
        AND EXTRACT(DAY FROM "occurred_at" AT TIME ZONE ${household.timezone}) = ${today.day}
      ORDER BY "occurred_at" DESC, "id" DESC
      LIMIT 20
    `)
    if (rows.length === 0) return []
    const ids = rows.map(row => row.id)
    const events = await this.prisma.journalEvent.findMany({
      where: { id: { in: ids }, householdId: membership.householdId, hiddenAt: null },
      include: this.eventInclude()
    })
    const byId = new Map(events.map(event => [event.id, event]))
    return ids.flatMap(id => {
      const event = byId.get(id)
      return event ? [this.toResponse(event, userId)] : []
    })
  }

  async upsertSupplement (userId: string, eventId: string, dto: UpsertJournalSupplementDto) {
    const membership = await this.getMembership(userId)
    await this.assertEvent(membership.householdId, eventId)
    const note = this.normalizeText(dto.note)
    const objectKeys = [...new Set((dto.imageObjectKeys ?? []).map(key => key.trim()).filter(Boolean))]

    if (!note && objectKeys.length === 0) {
      throw new BadRequestException('A note or at least one image is required.')
    }
    if (objectKeys.length > 6) {
      throw new BadRequestException('At most six images are allowed.')
    }

    const objects = await Promise.all(objectKeys.map(key => {
      return this.uploadsService.findScopedObject(membership.householdId, key)
    }))
    if (objects.some(object => !object || object.ownerUserId !== userId)) {
      throw new BadRequestException('Supplement image is unavailable.')
    }

    await this.prisma.$transaction(async tx => {
      const supplement = await tx.journalEventSupplement.upsert({
        where: { eventId_authorUserId: { eventId, authorUserId: userId } },
        create: { eventId, authorUserId: userId, note },
        update: { note }
      })
      await tx.journalEventSupplementImage.deleteMany({ where: { supplementId: supplement.id } })
      if (objects.length > 0) {
        await tx.journalEventSupplementImage.createMany({
          data: objects.map((object, index) => ({
            supplementId: supplement.id,
            uploadedObjectId: object!.id,
            sortOrder: index
          }))
        })
      }
    })
    return this.getEvent(userId, eventId)
  }

  async deleteSupplement (userId: string, eventId: string) {
    const membership = await this.getMembership(userId)
    await this.assertEvent(membership.householdId, eventId)
    await this.prisma.journalEventSupplement.deleteMany({
      where: { eventId, authorUserId: userId }
    })
  }

  async toggleReaction (userId: string, eventId: string, type: JournalReactionType) {
    const membership = await this.getMembership(userId)
    await this.assertEvent(membership.householdId, eventId)
    await this.prisma.$transaction(async tx => {
      const key = { eventId_userId_type: { eventId, userId, type } }
      const existing = await tx.journalEventReaction.findUnique({ where: key })
      if (existing) {
        await tx.journalEventReaction.delete({ where: key })
      } else {
        await tx.journalEventReaction.create({ data: { eventId, userId, type } })
      }
    })
    return this.getEvent(userId, eventId)
  }

  private async getMembership (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!membership) throw new NotFoundException('User does not belong to a household.')
    return membership
  }

  private async assertEvent (householdId: string, eventId: string) {
    const event = await this.prisma.journalEvent.findFirst({
      where: { id: eventId, householdId, hiddenAt: null },
      select: { id: true }
    })
    if (!event) throw new NotFoundException('Journal event not found.')
  }

  private async getScopedEvent (userId: string, eventId: string): Promise<JournalEventRecord> {
    const membership = await this.getMembership(userId)
    const event = await this.prisma.journalEvent.findFirst({
      where: { id: eventId, householdId: membership.householdId, hiddenAt: null },
      include: this.eventInclude()
    })
    if (!event) throw new NotFoundException('Journal event not found.')
    return event
  }

  private eventInclude () {
    return {
      supplements: {
        orderBy: { createdAt: 'asc' as const },
        include: {
          images: {
            orderBy: { sortOrder: 'asc' as const },
            include: { uploadedObject: true }
          }
        }
      },
      reactions: true
    }
  }

  private toResponse (event: JournalEventRecord, userId: string): JournalEventResponseDto {
    return {
      id: event.id,
      kind: event.kind,
      sourceType: event.sourceType,
      sourceId: event.sourceId,
      occurredAt: event.occurredAt.toISOString(),
      title: event.titleSnapshot,
      summary: event.summarySnapshot,
      payload: event.payloadSnapshot,
      supplements: event.supplements.map(supplement => ({
        id: supplement.id,
        authorUserId: supplement.authorUserId,
        note: supplement.note,
        images: supplement.images.map(image => ({
          objectKey: image.uploadedObject.objectKey,
          url: this.uploadsService.getPublicUrl(image.uploadedObject.objectKey),
          sortOrder: image.sortOrder
        })),
        createdAt: supplement.createdAt.toISOString(),
        updatedAt: supplement.updatedAt.toISOString()
      })),
      reactions: REACTION_TYPES.map(type => ({
        type,
        count: event.reactions.filter(reaction => reaction.type === type).length,
        selectedByCurrentUser: event.reactions.some(reaction => reaction.type === type && reaction.userId === userId)
      }))
    }
  }

  private normalizeText (value: string | null | undefined) {
    const normalized = value?.trim()
    return normalized || null
  }

  private encodeCursor (occurredAt: Date, id: string) {
    return Buffer.from(JSON.stringify({ occurredAt: occurredAt.toISOString(), id })).toString('base64url')
  }

  private decodeCursor (cursor: string): JournalCursor {
    try {
      const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as Partial<JournalCursor>
      const date = typeof value.occurredAt === 'string' ? new Date(value.occurredAt) : null
      if (!date || Number.isNaN(date.getTime()) || typeof value.id !== 'string' || !value.id.trim()) {
        throw new Error('invalid')
      }
      return { occurredAt: date.toISOString(), id: value.id }
    } catch {
      throw new BadRequestException('Invalid journal cursor.')
    }
  }

  private getDateParts (date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(date)
    return {
      month: Number(parts.find(part => part.type === 'month')?.value),
      day: Number(parts.find(part => part.type === 'day')?.value)
    }
  }
}
