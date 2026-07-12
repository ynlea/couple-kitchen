import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { CoupleNoteVisibility, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { CoupleNoteQueryDto, CreateCoupleNoteDto, UpdateCoupleNoteDto } from './dto/couple-note.dto'

@Injectable()
export class CoupleNotesService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  async list (userId: string, query: CoupleNoteQueryDto) {
    const membership = await this.membership(userId)
    return this.prisma.coupleNote.findMany({
      where: this.visibleWhere(membership.householdId, userId, query),
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }]
    })
  }

  async get (userId: string, noteId: string) {
    const membership = await this.membership(userId)
    const note = await this.prisma.coupleNote.findFirst({
      where: {
        id: noteId,
        ...this.visibleWhere(membership.householdId, userId, {})
      }
    })
    if (!note) throw new NotFoundException('Couple note not found.')
    return note
  }

  async create (userId: string, dto: CreateCoupleNoteDto) {
    const membership = await this.membership(userId)
    return this.prisma.coupleNote.create({
      data: {
        householdId: membership.householdId,
        authorUserId: userId,
        title: this.required(dto.title, 'title'),
        content: this.required(dto.content, 'content'),
        category: dto.category,
        visibility: dto.visibility,
        pinned: dto.pinned ?? false
      }
    })
  }

  async update (userId: string, noteId: string, dto: UpdateCoupleNoteDto) {
    const membership = await this.membership(userId)
    const result = await this.prisma.coupleNote.updateMany({
      where: {
        id: noteId,
        householdId: membership.householdId,
        authorUserId: userId,
        deletedAt: null
      },
      data: {
        title: dto.title === undefined ? undefined : this.required(dto.title, 'title'),
        content: dto.content === undefined ? undefined : this.required(dto.content, 'content'),
        category: dto.category,
        visibility: dto.visibility,
        pinned: dto.pinned
      }
    })
    if (result.count !== 1) throw new NotFoundException('Couple note not found.')
    return this.get(userId, noteId)
  }

  async remove (userId: string, noteId: string) {
    const membership = await this.membership(userId)
    const result = await this.prisma.coupleNote.updateMany({
      where: { id: noteId, householdId: membership.householdId, authorUserId: userId, deletedAt: null },
      data: { deletedAt: new Date() }
    })
    if (result.count !== 1) throw new NotFoundException('Couple note not found.')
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
}
