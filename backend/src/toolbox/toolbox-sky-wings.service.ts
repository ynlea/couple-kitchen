import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, SkyWingsState } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  ImportSkyWingsResponseDto,
  ImportSkyWingsStateDto,
  SKY_WING_HISTORY_KINDS,
  SaveSkyWingsStateDto,
  SkyWingAccountDto,
  SkyWingHistoryEntryDto,
  SkyWingHistoryKind,
  SkyWingsStateResponseDto
} from './dto/sky-wings.dto'

const MAX_ACCOUNTS = 50
const MAX_HISTORY = 60
const MAX_BASE_WINGS = 10000
const MIN_BASE_WINGS = 1
const MAX_ACCOUNT_NAME_LENGTH = 40

type SkyWingsStateRecord = SkyWingsState & {
  lastUpdatedByUser: {
    id: string
    nickname: string | null
  } | null
}

@Injectable()
export class ToolboxSkyWingsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  async getState (userId: string): Promise<SkyWingsStateResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const state = await this.prisma.skyWingsState.findUnique({
      where: { householdId: membership.householdId },
      include: this.responseInclude
    })

    if (!state) {
      return this.emptyResponse()
    }

    return this.toResponse(state)
  }

  async saveState (userId: string, dto: SaveSkyWingsStateDto): Promise<SkyWingsStateResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const accounts = this.sanitizeAccounts(dto.accounts)
    const history = this.sanitizeHistory(dto.history)

    const saved = await this.prisma.$transaction(async tx => {
      const existing = await tx.skyWingsState.findUnique({
        where: { householdId: membership.householdId }
      })

      if (!existing) {
        if (dto.expectedVersion !== undefined && dto.expectedVersion !== 0) {
          throw new ConflictException('云端光翼数据已更新，请刷新后再试。')
        }

        return this.createRecordOrThrowConflict(tx, membership.householdId, userId, accounts, history)
      }

      if (dto.expectedVersion !== undefined && existing.version !== dto.expectedVersion) {
        throw new ConflictException('云端光翼数据已被空间成员更新，请刷新后再试。')
      }

      const updated = await tx.skyWingsState.updateMany({
        where: {
          householdId: membership.householdId,
          version: existing.version
        },
        data: {
          accounts: accounts as unknown as Prisma.InputJsonValue,
          history: history as unknown as Prisma.InputJsonValue,
          version: { increment: 1 },
          lastUpdatedByUserId: userId
        }
      })

      if (updated.count === 0) {
        throw new ConflictException('云端光翼数据已被空间成员更新，请刷新后再试。')
      }

      return tx.skyWingsState.findUniqueOrThrow({
        where: { householdId: membership.householdId },
        include: this.responseInclude
      })
    })

    return this.toResponse(saved)
  }

  /**
   * 首次访问新版本时把本机光翼存档迁移到共享空间：
   * - upload_if_empty：仅在云端尚无账号时自动上传，否则返回 conflict 交由用户确认；
   * - merge：把本机新增账号合并进云端（跳过完全重复项，并对重名账号自动区分）；
   * - replace：以本机数据覆盖云端。
   */
  async importLocalState (
    userId: string,
    dto: ImportSkyWingsStateDto
  ): Promise<ImportSkyWingsResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const incomingAccounts = this.sanitizeAccounts(dto.accounts)
    const incomingHistory = this.sanitizeHistory(dto.history ?? [])

    return this.prisma.$transaction(async tx => {
      const existing = await tx.skyWingsState.findUnique({
        where: { householdId: membership.householdId },
        include: this.responseInclude
      })

      const existingAccounts = existing ? this.sanitizeAccounts(existing.accounts) : []
      const existingHistory = existing ? this.sanitizeHistory(existing.history) : []
      const cloudHasData = existingAccounts.length > 0

      if (dto.mode === 'upload_if_empty') {
        if (cloudHasData && existing) {
          return {
            outcome: 'conflict',
            state: this.toResponse(existing)
          }
        }

        if (incomingAccounts.length === 0 && incomingHistory.length === 0) {
          return {
            outcome: 'uploaded',
            state: existing ? this.toResponse(existing) : this.emptyResponse()
          }
        }

        if (!existing) {
          try {
            const created = await this.createRecord(
              tx,
              membership.householdId,
              userId,
              incomingAccounts,
              incomingHistory
            )
            return {
              outcome: 'uploaded',
              state: this.toResponse(created)
            }
          } catch (error) {
            if (this.isUniqueConstraintError(error)) {
              const latest = await tx.skyWingsState.findUnique({
                where: { householdId: membership.householdId },
                include: this.responseInclude
              })
              if (latest) {
                return {
                  outcome: 'conflict',
                  state: this.toResponse(latest)
                }
              }
            }
            throw error
          }
        }

        const updated = await this.updateVersionedOrThrowConflict(
          tx,
          membership.householdId,
          existing.version,
          userId,
          incomingAccounts,
          incomingHistory
        )
        return {
          outcome: 'uploaded',
          state: this.toResponse(updated)
        }
      }

      if (dto.mode === 'merge') {
        const mergedAccounts = this.mergeAccounts(existingAccounts, incomingAccounts)
        const mergedHistory = this.mergeHistory(existingHistory, incomingHistory)

        if (!existing) {
          const created = await this.createRecordOrThrowConflict(
            tx,
            membership.householdId,
            userId,
            mergedAccounts,
            mergedHistory
          )
          return {
            outcome: 'merged',
            state: this.toResponse(created)
          }
        }

        const updated = await this.updateVersionedOrThrowConflict(
          tx,
          membership.householdId,
          existing.version,
          userId,
          mergedAccounts,
          mergedHistory
        )
        return {
          outcome: 'merged',
          state: this.toResponse(updated)
        }
      }

      // mode === 'replace'
      if (!existing) {
        const created = await this.createRecordOrThrowConflict(
          tx,
          membership.householdId,
          userId,
          incomingAccounts,
          incomingHistory
        )
        return {
          outcome: 'replaced',
          state: this.toResponse(created)
        }
      }

      const updated = await this.updateVersionedOrThrowConflict(
        tx,
        membership.householdId,
        existing.version,
        userId,
        incomingAccounts,
        incomingHistory
      )
      return {
        outcome: 'replaced',
        state: this.toResponse(updated)
      }
    })
  }

  private readonly responseInclude = {
    lastUpdatedByUser: {
      select: {
        id: true,
        nickname: true
      }
    }
  } satisfies Prisma.SkyWingsStateInclude

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private createRecord (
    tx: Prisma.TransactionClient,
    householdId: string,
    userId: string,
    accounts: SkyWingAccountDto[],
    history: SkyWingHistoryEntryDto[]
  ) {
    return tx.skyWingsState.create({
      data: {
        householdId,
        accounts: accounts as unknown as Prisma.InputJsonValue,
        history: history as unknown as Prisma.InputJsonValue,
        version: 1,
        lastUpdatedByUserId: userId
      },
      include: this.responseInclude
    })
  }

  private async createRecordOrThrowConflict (
    tx: Prisma.TransactionClient,
    householdId: string,
    userId: string,
    accounts: SkyWingAccountDto[],
    history: SkyWingHistoryEntryDto[]
  ) {
    try {
      return await this.createRecord(tx, householdId, userId, accounts, history)
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException('云端光翼数据已更新，请刷新后再试。')
      }
      throw error
    }
  }

  private async updateVersionedOrThrowConflict (
    tx: Prisma.TransactionClient,
    householdId: string,
    expectedVersion: number,
    userId: string,
    accounts: SkyWingAccountDto[],
    history: SkyWingHistoryEntryDto[]
  ) {
    const updated = await tx.skyWingsState.updateMany({
      where: {
        householdId,
        version: expectedVersion
      },
      data: {
        accounts: accounts as unknown as Prisma.InputJsonValue,
        history: history as unknown as Prisma.InputJsonValue,
        version: { increment: 1 },
        lastUpdatedByUserId: userId
      }
    })

    if (updated.count === 0) {
      throw new ConflictException('云端光翼数据已被空间成员更新，请刷新后再试。')
    }

    return tx.skyWingsState.findUniqueOrThrow({
      where: { householdId },
      include: this.responseInclude
    })
  }

  private isUniqueConstraintError (error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  }

  private mergeAccounts (
    cloudAccounts: SkyWingAccountDto[],
    incomingAccounts: SkyWingAccountDto[]
  ): SkyWingAccountDto[] {
    const merged: SkyWingAccountDto[] = cloudAccounts.map(account => ({
      ...account,
      collectedChildIds: [...account.collectedChildIds]
    }))
    const existingIds = new Set(merged.map(account => account.id))
    const usedNames = new Set(merged.map(account => account.name))

    for (const incoming of incomingAccounts) {
      if (merged.length >= MAX_ACCOUNTS) break
      if (existingIds.has(incoming.id)) continue
      if (merged.some(existing => this.isSameAccountSnapshot(existing, incoming))) continue

      const nextName = this.allocateUniqueName(incoming.name, usedNames)
      existingIds.add(incoming.id)
      usedNames.add(nextName)
      merged.push({
        ...incoming,
        name: nextName,
        collectedChildIds: [...incoming.collectedChildIds]
      })
    }

    return merged
  }

  private isSameAccountSnapshot (left: SkyWingAccountDto, right: SkyWingAccountDto) {
    if (left.name !== right.name || left.baseWings !== right.baseWings) return false
    if (left.collectedChildIds.length !== right.collectedChildIds.length) return false
    const leftSet = new Set(left.collectedChildIds)
    return right.collectedChildIds.every(childId => leftSet.has(childId))
  }

  private allocateUniqueName (baseName: string, usedNames: Set<string>) {
    if (!usedNames.has(baseName)) return baseName

    const firstCandidate = this.withSuffix(baseName, '（本机）')
    if (!usedNames.has(firstCandidate)) return firstCandidate

    for (let index = 2; index <= MAX_ACCOUNTS; index += 1) {
      const candidate = this.withSuffix(baseName, `（本机${index}）`)
      if (!usedNames.has(candidate)) return candidate
    }

    return firstCandidate
  }

  private withSuffix (baseName: string, suffix: string) {
    const maxPrefixLen = Math.max(1, MAX_ACCOUNT_NAME_LENGTH - suffix.length)
    return `${baseName.slice(0, maxPrefixLen)}${suffix}`
  }

  private mergeHistory (
    cloudHistory: SkyWingHistoryEntryDto[],
    incomingHistory: SkyWingHistoryEntryDto[]
  ): SkyWingHistoryEntryDto[] {
    const byId = new Map<string, SkyWingHistoryEntryDto>()
    for (const entry of cloudHistory) {
      byId.set(entry.id, entry)
    }
    for (const entry of incomingHistory) {
      if (!byId.has(entry.id)) {
        byId.set(entry.id, entry)
      }
    }

    return Array.from(byId.values())
      .sort((left, right) => right.createdAt - left.createdAt)
      .slice(0, MAX_HISTORY)
  }

  private sanitizeAccounts (raw: unknown): SkyWingAccountDto[] {
    if (!Array.isArray(raw)) return []
    const now = Date.now()
    const seenIds = new Set<string>()
    const result: SkyWingAccountDto[] = []

    for (const item of raw) {
      if (result.length >= MAX_ACCOUNTS) break
      if (!item || typeof item !== 'object') continue
      const candidate = item as Partial<SkyWingAccountDto>
      if (typeof candidate.id !== 'string' || !candidate.id.trim()) continue
      const id = candidate.id.trim().slice(0, 120)
      if (seenIds.has(id)) continue
      seenIds.add(id)

      const rawBase = Number(candidate.baseWings)
      const baseWings = Number.isFinite(rawBase)
        ? Math.min(MAX_BASE_WINGS, Math.max(MIN_BASE_WINGS, Math.round(rawBase)))
        : MIN_BASE_WINGS

      const rawName = typeof candidate.name === 'string' ? candidate.name.trim().slice(0, MAX_ACCOUNT_NAME_LENGTH) : ''
      const collectedChildIds = Array.isArray(candidate.collectedChildIds)
        ? Array.from(new Set(
          candidate.collectedChildIds
            .filter((childId): childId is string => typeof childId === 'string' && Boolean(childId.trim()))
            .map(childId => childId.trim().slice(0, 80))
        )).slice(0, 120)
        : []

      const createdAt = Number(candidate.createdAt)
      const updatedAt = Number(candidate.updatedAt)

      result.push({
        id,
        name: rawName || '未命名',
        baseWings,
        collectedChildIds,
        createdAt: Number.isFinite(createdAt) && createdAt > 0 ? Math.round(createdAt) : now,
        updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? Math.round(updatedAt) : now
      })
    }

    return result
  }

  private sanitizeHistory (raw: unknown): SkyWingHistoryEntryDto[] {
    if (!Array.isArray(raw)) return []
    const now = Date.now()
    const seenIds = new Set<string>()
    const validKinds = new Set<string>(SKY_WING_HISTORY_KINDS)
    const result: SkyWingHistoryEntryDto[] = []

    for (const item of raw) {
      if (result.length >= MAX_HISTORY) break
      if (!item || typeof item !== 'object') continue
      const candidate = item as Partial<SkyWingHistoryEntryDto>
      if (typeof candidate.id !== 'string' || !candidate.id.trim()) continue
      const id = candidate.id.trim().slice(0, 120)
      if (seenIds.has(id)) continue
      if (typeof candidate.kind !== 'string' || !validKinds.has(candidate.kind)) continue
      seenIds.add(id)

      const createdAt = Number(candidate.createdAt)
      const accountIds = Array.isArray(candidate.accountIds)
        ? candidate.accountIds
          .filter((accountId): accountId is string => typeof accountId === 'string' && Boolean(accountId.trim()))
          .map(accountId => accountId.trim().slice(0, 120))
          .slice(0, MAX_ACCOUNTS)
        : undefined
      const accountNames = Array.isArray(candidate.accountNames)
        ? candidate.accountNames
          .filter((name): name is string => typeof name === 'string' && Boolean(name.trim()))
          .map(name => name.trim().slice(0, MAX_ACCOUNT_NAME_LENGTH))
          .slice(0, MAX_ACCOUNTS)
        : undefined
      const detail = typeof candidate.detail === 'string' && candidate.detail.trim()
        ? candidate.detail.trim().slice(0, 400)
        : undefined

      result.push({
        id,
        kind: candidate.kind as SkyWingHistoryKind,
        label: typeof candidate.label === 'string' ? candidate.label.trim().slice(0, 160) : '',
        createdAt: Number.isFinite(createdAt) && createdAt > 0 ? Math.round(createdAt) : now,
        ...(accountIds && accountIds.length > 0 ? { accountIds } : {}),
        ...(accountNames && accountNames.length > 0 ? { accountNames } : {}),
        ...(detail ? { detail } : {}),
        accounts: this.sanitizeAccounts(candidate.accounts)
      })
    }

    return result
  }

  private emptyResponse (): SkyWingsStateResponseDto {
    return {
      exists: false,
      version: 0,
      accounts: [],
      history: [],
      lastUpdatedBy: null,
      updatedAt: null
    }
  }

  private toResponse (record: SkyWingsStateRecord): SkyWingsStateResponseDto {
    return {
      exists: true,
      version: record.version,
      accounts: this.sanitizeAccounts(record.accounts),
      history: this.sanitizeHistory(record.history),
      lastUpdatedBy: record.lastUpdatedByUser
        ? {
            id: record.lastUpdatedByUser.id,
            nickname: record.lastUpdatedByUser.nickname
          }
        : null,
      updatedAt: record.updatedAt.toISOString()
    }
  }
}
