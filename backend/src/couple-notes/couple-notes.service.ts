import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { CoupleNote, CoupleNoteRemindAudience, CoupleNoteVisibility, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { zonedDateTimeToUtc } from '../common/utils/timezone-date'
import { PrismaService } from '../prisma/prisma.service'
import { ReminderSchedulerService } from '../reminders/reminder-scheduler.service'
import { CoupleNoteQueryDto, CreateCoupleNoteDto, UpdateCoupleNoteDto } from './dto/couple-note.dto'

const DEFAULT_REMIND_TIME = '09:00'

@Injectable()
export class CoupleNotesService {
  private readonly logger = new Logger(CoupleNotesService.name)

  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly reminders: ReminderSchedulerService
  ) {}

  async list (userId: string, query: CoupleNoteQueryDto) {
    const membership = await this.membership(userId)
    const timezone = await this.householdTimezone(membership.householdId)
    const notes = await this.prisma.coupleNote.findMany({
      where: this.visibleWhere(membership.householdId, userId, query),
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }]
    })
    return notes.map(note => this.present(note, timezone))
  }

  async get (userId: string, noteId: string) {
    const membership = await this.membership(userId)
    const timezone = await this.householdTimezone(membership.householdId)
    const note = await this.prisma.coupleNote.findFirst({
      where: {
        id: noteId,
        ...this.visibleWhere(membership.householdId, userId, {})
      }
    })
    if (!note) throw new NotFoundException('Couple note not found.')
    return this.present(note, timezone)
  }

  async create (userId: string, dto: CreateCoupleNoteDto) {
    const membership = await this.membership(userId)
    const household = await this.householdWithMembers(membership.householdId)
    const reminder = this.normalizeReminder(dto, dto.visibility)
    const note = await this.prisma.coupleNote.create({
      data: {
        householdId: membership.householdId,
        authorUserId: userId,
        title: this.required(dto.title, 'title'),
        content: this.required(dto.content, 'content'),
        category: dto.category,
        visibility: dto.visibility,
        pinned: dto.pinned ?? false,
        ...reminder
      }
    })
    await this.syncReminderJobs(note, household)
    return this.present(note, household.timezone)
  }

  async update (userId: string, noteId: string, dto: UpdateCoupleNoteDto) {
    const membership = await this.membership(userId)
    const existing = await this.prisma.coupleNote.findFirst({
      where: {
        id: noteId,
        householdId: membership.householdId,
        authorUserId: userId,
        deletedAt: null
      }
    })
    if (!existing) throw new NotFoundException('Couple note not found.')

    const nextVisibility = dto.visibility ?? existing.visibility
    const reminderTouched =
      dto.remindDate !== undefined ||
      dto.remindTime !== undefined ||
      dto.remindAudience !== undefined ||
      dto.visibility !== undefined

    // Private always forces self. When only visibility flips, coerce existing both
    // instead of treating the stored audience as an explicit client request.
    const nextAudience = dto.remindAudience !== undefined
      ? dto.remindAudience
      : (nextVisibility === CoupleNoteVisibility.private
        ? CoupleNoteRemindAudience.self
        : existing.remindAudience)

    const reminder = reminderTouched
      ? this.normalizeReminder({
        remindDate: dto.remindDate === undefined ? this.dateKey(existing.remindDate) : dto.remindDate,
        remindTime: dto.remindTime === undefined ? existing.remindTime : dto.remindTime,
        remindAudience: nextAudience
      }, nextVisibility)
      : null

    const reminderChanged = reminder
      ? this.dateKey(existing.remindDate) !== reminder.remindDate?.toISOString().slice(0, 10) ||
        (existing.remindTime ?? null) !== (reminder.remindTime ?? null) ||
        (existing.remindAudience ?? null) !== (reminder.remindAudience ?? null)
      : false

    const note = await this.prisma.coupleNote.update({
      where: { id: noteId },
      data: {
        title: dto.title === undefined ? undefined : this.required(dto.title, 'title'),
        content: dto.content === undefined ? undefined : this.required(dto.content, 'content'),
        category: dto.category,
        visibility: dto.visibility,
        pinned: dto.pinned,
        ...(reminder
          ? {
              ...reminder,
              reminderNotifiedAt: reminderChanged ? null : existing.reminderNotifiedAt
            }
          : {})
      }
    })
    const household = await this.householdWithMembers(membership.householdId)
    if (reminderTouched) {
      await this.syncReminderJobs(note, household)
    }
    return this.present(note, household.timezone)
  }

  async remove (userId: string, noteId: string) {
    const membership = await this.membership(userId)
    const result = await this.prisma.coupleNote.updateMany({
      where: { id: noteId, householdId: membership.householdId, authorUserId: userId, deletedAt: null },
      data: { deletedAt: new Date() }
    })
    if (result.count !== 1) throw new NotFoundException('Couple note not found.')
    try {
      await this.reminders.cancelCoupleNoteReminders(noteId)
    } catch (error) {
      this.logger.warn(`Failed to cancel reminder jobs for deleted note ${noteId}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  private async syncReminderJobs (
    note: CoupleNote,
    household: { timezone: string, members: Array<{ userId: string }> }
  ) {
    try {
      if (!note.remindDate || note.deletedAt) {
        await this.reminders.cancelCoupleNoteReminders(note.id)
        return
      }
      await this.reminders.scheduleCoupleNoteReminder(
        note,
        household.timezone || 'Asia/Shanghai',
        household.members.map(member => member.userId)
      )
    } catch (error) {
      // DB write already succeeded; reconcile will re-schedule. Keep the request successful.
      this.logger.error(`Failed to sync reminder jobs for note ${note.id}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  private present (note: CoupleNote, timezone: string) {
    const remindDate = this.dateKey(note.remindDate)
    const hasReminder = Boolean(remindDate)
    const remindTime = hasReminder ? (note.remindTime ?? null) : null
    const effectiveTime = hasReminder ? (remindTime ?? DEFAULT_REMIND_TIME) : null
    const effectiveAt = hasReminder && remindDate && effectiveTime
      ? zonedDateTimeToUtc(remindDate, effectiveTime, timezone)
      : null
    return {
      id: note.id,
      householdId: note.householdId,
      authorUserId: note.authorUserId,
      title: note.title,
      content: note.content,
      category: note.category,
      visibility: note.visibility,
      pinned: note.pinned,
      remindDate,
      remindTime,
      remindAudience: hasReminder ? (note.remindAudience ?? CoupleNoteRemindAudience.self) : null,
      hasReminder,
      reminderOverdue: Boolean(effectiveAt && effectiveAt.getTime() <= Date.now()),
      createdAt: note.createdAt,
      updatedAt: note.updatedAt
    }
  }

  private normalizeReminder (
    input: {
      remindDate?: string | null
      remindTime?: string | null
      remindAudience?: CoupleNoteRemindAudience | null
    },
    visibility: CoupleNoteVisibility
  ) {
    const remindDate = input.remindDate?.trim() || null
    if (!remindDate) {
      return {
        remindDate: null,
        remindTime: null,
        remindAudience: null,
        reminderNotifiedAt: null
      }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(remindDate)) {
      throw new BadRequestException('remindDate must be YYYY-MM-DD.')
    }

    const remindTime = input.remindTime?.trim() || null
    if (remindTime && !/^\d{2}:\d{2}$/.test(remindTime)) {
      throw new BadRequestException('remindTime must be HH:mm.')
    }
    if (remindTime) {
      const [hourText, minuteText] = remindTime.split(':')
      const hour = Number(hourText)
      const minute = Number(minuteText)
      if (hour > 23 || minute > 59) throw new BadRequestException('remindTime must be a valid HH:mm.')
    }

    let remindAudience = input.remindAudience ?? CoupleNoteRemindAudience.self
    if (visibility === CoupleNoteVisibility.private) {
      if (input.remindAudience === CoupleNoteRemindAudience.both) {
        throw new BadRequestException('Private notes can only remind the author.')
      }
      remindAudience = CoupleNoteRemindAudience.self
    }

    return {
      remindDate: new Date(`${remindDate}T00:00:00.000Z`),
      remindTime,
      remindAudience,
      reminderNotifiedAt: null as Date | null
    }
  }

  private dateKey (value: Date | string | null | undefined) {
    if (!value) return null
    if (typeof value === 'string') return value.slice(0, 10)
    return value.toISOString().slice(0, 10)
  }

  private visibleWhere (
    householdId: string,
    userId: string,
    query: CoupleNoteQueryDto
  ): Prisma.CoupleNoteWhereInput {
    const search = query.search?.trim()
    return {
      householdId,
      deletedAt: null,
      category: query.category,
      AND: [
        {
          OR: [
            { visibility: CoupleNoteVisibility.shared },
            { visibility: CoupleNoteVisibility.private, authorUserId: userId }
          ]
        },
        ...(search
          ? [{ OR: [{ title: { contains: search, mode: 'insensitive' as const } }, { content: { contains: search, mode: 'insensitive' as const } }] }]
          : [])
      ]
    }
  }

  private required (value: string, field: string) {
    const normalized = value.trim()
    if (!normalized) throw new BadRequestException(`${field} is required.`)
    return normalized
  }

  private async membership (userId: string) {
    const value = await this.currentSessionService.getCurrentMembershipForUserId(userId)
    if (!value) throw new NotFoundException('User does not belong to a household.')
    return value
  }

  private async householdTimezone (householdId: string) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { timezone: true }
    })
    if (!household) throw new NotFoundException('Household not found.')
    return household.timezone || 'Asia/Shanghai'
  }

  private async householdWithMembers (householdId: string) {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: {
        timezone: true,
        members: { select: { userId: true } }
      }
    })
    if (!household) throw new NotFoundException('Household not found.')
    return {
      timezone: household.timezone || 'Asia/Shanghai',
      members: household.members
    }
  }
}
