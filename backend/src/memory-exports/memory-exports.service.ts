import { BadRequestException, ConflictException, GoneException, Injectable, NotFoundException } from '@nestjs/common'
import { JournalEventKind, MemoryExport, MemoryExportStatus } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { addCalendarDays, calendarDayDiff, zonedDateStartToUtc } from '../common/utils/timezone-date'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import { MemoryExportSelectionDto } from './dto/memory-export.dto'
import { MEMORY_EXPORT_JOB_KIND } from './memory-export-generator.service'
import { MemoryExportStorageService } from './memory-export-storage.service'

const MAX_RANGE_DAYS = 366
const MAX_EVENTS = 500
const ALL_KINDS = Object.values(JournalEventKind)

@Injectable()
export class MemoryExportsService {
  constructor (private readonly prisma: PrismaService, private readonly currentSession: CurrentSessionService, private readonly uploads: UploadsService, private readonly storage: MemoryExportStorageService) {}

  async preview (userId: string, selection: MemoryExportSelectionDto) {
    const scope = await this.resolveScope(userId, selection)
    const events = await this.findEvents(scope.householdId, scope.start, scope.endExclusive, scope.kinds)
    const firstImage = events.flatMap(event => event.supplements).flatMap(item => item.images).at(0)?.uploadedObject
    return { count: events.length, kinds: scope.kinds, rangeStart: selection.rangeStart, rangeEnd: selection.rangeEnd, coverImageUrl: firstImage ? this.uploads.getPublicUrl(firstImage.objectKey) : null, sampleTitles: events.slice(0, 3).map(event => event.titleSnapshot) }
  }

  async create (userId: string, selection: MemoryExportSelectionDto) {
    const scope = await this.resolveScope(userId, selection)
    const events = await this.findEvents(scope.householdId, scope.start, scope.endExclusive, scope.kinds)
    if (events.length === 0) throw new BadRequestException('No journal events match this export range.')
    const value = await this.prisma.$transaction(async tx => {
      const created = await tx.memoryExport.create({ data: { householdId: scope.householdId, requesterUserId: userId, rangeStart: scope.start, rangeEnd: scope.endExclusive, kinds: scope.kinds, eventIdsSnapshot: events.map(event => event.id) } })
      await tx.backgroundJob.create({ data: { householdId: scope.householdId, kind: MEMORY_EXPORT_JOB_KIND, dedupeKey: created.id, payload: { exportId: created.id } } })
      return created
    })
    return this.toResponse(value)
  }

  async list (userId: string) {
    const membership = await this.membership(userId)
    await this.prisma.memoryExport.updateMany({ where: { householdId: membership.householdId, status: MemoryExportStatus.succeeded, expiresAt: { lte: new Date() } }, data: { status: MemoryExportStatus.expired } })
    const values = await this.prisma.memoryExport.findMany({ where: { householdId: membership.householdId, requesterUserId: userId }, orderBy: { createdAt: 'desc' }, take: 30 })
    return values.map(value => this.toResponse(value))
  }

  async get (userId: string, id: string) {
    const value = await this.scoped(userId, id)
    if (value.status === MemoryExportStatus.succeeded && value.expiresAt && value.expiresAt <= new Date()) {
      const expired = await this.prisma.memoryExport.update({ where: { id }, data: { status: MemoryExportStatus.expired } })
      return this.toResponse(expired)
    }
    return this.toResponse(value)
  }

  async retry (userId: string, id: string) {
    const value = await this.scoped(userId, id)
    if (value.status !== MemoryExportStatus.failed && value.status !== MemoryExportStatus.expired) throw new ConflictException('Only failed or expired exports can be retried.')
    if (value.objectKey) await this.storage.remove(value.objectKey)
    await this.prisma.$transaction(async tx => {
      await tx.memoryExport.update({ where: { id }, data: { status: MemoryExportStatus.queued, objectKey: null, fileSize: null, expiresAt: null, errorCode: null, warnings: [], startedAt: null, completedAt: null } })
      await tx.backgroundJob.update({ where: { kind_dedupeKey: { kind: MEMORY_EXPORT_JOB_KIND, dedupeKey: id } }, data: { status: 'queued', availableAt: new Date(), attempts: 0, leaseOwner: null, leaseExpiresAt: null, lastError: null, completedAt: null } })
    })
    return this.get(userId, id)
  }

  async download (userId: string, id: string) {
    const value = await this.scoped(userId, id)
    if (value.status === MemoryExportStatus.expired || (value.expiresAt && value.expiresAt <= new Date())) throw new GoneException('Export has expired.')
    if (value.status !== MemoryExportStatus.succeeded || !value.objectKey) throw new ConflictException('Export is not ready.')
    const end = addCalendarDays(value.rangeEnd.toISOString().slice(0, 10), -1)
    return { buffer: await this.storage.getPdf(value.objectKey), filename: `our-memories-${value.rangeStart.toISOString().slice(0, 10)}-${end}.pdf` }
  }

  private async resolveScope (userId: string, selection: MemoryExportSelectionDto) {
    const membership = await this.membership(userId)
    const household = await this.prisma.household.findUnique({ where: { id: membership.householdId }, select: { timezone: true } })
    if (!household) throw new NotFoundException('Household not found.')
    const days = calendarDayDiff(selection.rangeStart, selection.rangeEnd)
    if (days < 0 || days >= MAX_RANGE_DAYS) throw new BadRequestException(`Export range must be between 1 and ${MAX_RANGE_DAYS} days.`)
    const kinds = selection.kinds?.length ? selection.kinds : ALL_KINDS
    return { householdId: membership.householdId, kinds, start: zonedDateStartToUtc(selection.rangeStart, household.timezone), endExclusive: zonedDateStartToUtc(addCalendarDays(selection.rangeEnd, 1), household.timezone) }
  }

  private async findEvents (householdId: string, start: Date, endExclusive: Date, kinds: JournalEventKind[]) {
    const events = await this.prisma.journalEvent.findMany({ where: { householdId, hiddenAt: null, occurredAt: { gte: start, lt: endExclusive }, kind: { in: kinds } }, orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }], take: MAX_EVENTS + 1, include: { supplements: { include: { images: { orderBy: { sortOrder: 'asc' }, include: { uploadedObject: true } } } } } })
    if (events.length > MAX_EVENTS) throw new BadRequestException(`An export can contain at most ${MAX_EVENTS} events.`)
    return events
  }

  private async membership (userId: string) { const value = await this.currentSession.getCurrentMembershipForUserId(userId); if (!value) throw new NotFoundException('User does not belong to a household.'); return value }
  private async scoped (userId: string, id: string) { const membership = await this.membership(userId); const value = await this.prisma.memoryExport.findFirst({ where: { id, householdId: membership.householdId, requesterUserId: userId } }); if (!value) throw new NotFoundException('Memory export not found.'); return value }
  private toResponse (value: MemoryExport) { const end = addCalendarDays(value.rangeEnd.toISOString().slice(0, 10), -1); return { ...value, rangeStart: value.rangeStart.toISOString().slice(0, 10), rangeEnd: end, expiresAt: value.expiresAt?.toISOString() ?? null, startedAt: value.startedAt?.toISOString() ?? null, completedAt: value.completedAt?.toISOString() ?? null, createdAt: value.createdAt.toISOString(), updatedAt: value.updatedAt.toISOString(), downloadReady: value.status === MemoryExportStatus.succeeded && Boolean(value.objectKey) && Boolean(value.expiresAt && value.expiresAt > new Date()) } }
}
