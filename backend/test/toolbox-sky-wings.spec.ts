import { ConflictException, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { SkyWingAccountDto, SkyWingHistoryEntryDto } from '../src/toolbox/dto/sky-wings.dto'
import { ToolboxSkyWingsService } from '../src/toolbox/toolbox-sky-wings.service'

describe('ToolboxSkyWingsService', () => {
  it('returns an empty default state when household has no sky wings record yet', async () => {
    const prisma = {
      skyWingsState: {
        findUnique: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    const state = await service.getState('user-1')

    expect(state).toEqual({
      exists: false,
      version: 0,
      accounts: [],
      history: [],
      lastUpdatedBy: null,
      updatedAt: null
    })
    expect(prisma.skyWingsState.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { householdId: 'household-1' }
    }))
  })

  it('rejects users without a household membership', async () => {
    const prisma = {
      skyWingsState: { findUnique: jest.fn() }
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService(null))

    await expect(service.getState('user-1')).rejects.toBeInstanceOf(NotFoundException)
    expect(prisma.skyWingsState.findUnique).not.toHaveBeenCalled()
  })

  it('creates initial household state and increments version on subsequent saves', async () => {
    const account = createAccount({ id: 'acc-1', name: '大号', baseWings: 120 })
    const createdRecord = createStateRecord({ version: 1, accounts: [account] })
    const updatedRecord = createStateRecord({
      version: 2,
      accounts: [{ ...account, collectedChildIds: ['dawn-main'] }]
    })

    const tx = {
      skyWingsState: {
        findUnique: jest.fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(createdRecord),
        create: jest.fn().mockResolvedValue(createdRecord),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(updatedRecord)
      }
    }
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    const first = await service.saveState('user-1', {
      accounts: [account],
      history: [],
      expectedVersion: 0
    })
    expect(first.exists).toBe(true)
    expect(first.version).toBe(1)

    const second = await service.saveState('user-1', {
      accounts: [{ ...account, collectedChildIds: ['dawn-main'] }],
      history: [],
      expectedVersion: 1
    })
    expect(second.version).toBe(2)
    expect(tx.skyWingsState.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { householdId: 'household-1', version: 1 }
    }))
  })

  it('throws ConflictException when expectedVersion is stale', async () => {
    const existing = createStateRecord({ version: 3, accounts: [createAccount()] })
    const tx = {
      skyWingsState: {
        findUnique: jest.fn().mockResolvedValue(existing),
        updateMany: jest.fn()
      }
    }
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    await expect(service.saveState('user-1', {
      accounts: [createAccount()],
      history: [],
      expectedVersion: 2
    })).rejects.toBeInstanceOf(ConflictException)
    expect(tx.skyWingsState.updateMany).not.toHaveBeenCalled()
  })

  it('uploads local accounts automatically when cloud is empty under upload_if_empty mode', async () => {
    const localAccount = createAccount({ id: 'local-1', name: '大号', baseWings: 132 })
    const createdRecord = createStateRecord({ version: 1, accounts: [localAccount] })
    const tx = {
      skyWingsState: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(createdRecord)
      }
    }
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    const result = await service.importLocalState('user-1', {
      mode: 'upload_if_empty',
      accounts: [localAccount],
      history: []
    })

    expect(result.outcome).toBe('uploaded')
    expect(result.state.version).toBe(1)
    expect(result.state.accounts).toHaveLength(1)
  })

  it('returns conflict without overwriting when cloud already has accounts under upload_if_empty', async () => {
    const cloudAccount = createAccount({ id: 'cloud-1', name: '大号', baseWings: 140 })
    const localAccount = createAccount({ id: 'local-1', name: '小号', baseWings: 108 })
    const existing = createStateRecord({ version: 2, accounts: [cloudAccount] })
    const tx = {
      skyWingsState: {
        findUnique: jest.fn().mockResolvedValue(existing),
        updateMany: jest.fn(),
        create: jest.fn()
      }
    }
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    const result = await service.importLocalState('user-2', {
      mode: 'upload_if_empty',
      accounts: [localAccount],
      history: []
    })

    expect(result.outcome).toBe('conflict')
    expect(result.state.accounts.map(a => a.id)).toEqual(['cloud-1'])
    expect(tx.skyWingsState.updateMany).not.toHaveBeenCalled()
    expect(tx.skyWingsState.create).not.toHaveBeenCalled()
  })

  it('merges distinct local accounts, skips identical copies, and disambiguates duplicate names', async () => {
    const cloudMain = createAccount({ id: 'cloud-1', name: '大号', baseWings: 140, collectedChildIds: ['dawn-main'] })
    const identicalLocal = createAccount({ id: 'local-dup', name: '大号', baseWings: 140, collectedChildIds: ['dawn-main'] })
    const partnerMain = createAccount({ id: 'local-2', name: '大号', baseWings: 118, collectedChildIds: ['prairie-butterfly'] })
    const cloudHistory = createHistoryEntry({ id: 'h-1', createdAt: 2000 })
    const localHistory = createHistoryEntry({ id: 'h-2', createdAt: 3000 })

    const existing = createStateRecord({
      version: 2,
      accounts: [cloudMain],
      history: [cloudHistory]
    })

    let persistedAccounts: SkyWingAccountDto[] = []
    let persistedHistory: SkyWingHistoryEntryDto[] = []

    const tx = {
      skyWingsState: {
        findUnique: jest.fn().mockResolvedValue(existing),
        updateMany: jest.fn().mockImplementation((args: { data: { accounts: SkyWingAccountDto[], history: SkyWingHistoryEntryDto[] } }) => {
          persistedAccounts = args.data.accounts
          persistedHistory = args.data.history
          return Promise.resolve({ count: 1 })
        }),
        findUniqueOrThrow: jest.fn().mockImplementation(() => Promise.resolve(createStateRecord({
          version: 3,
          accounts: persistedAccounts,
          history: persistedHistory
        })))
      }
    }
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new ToolboxSkyWingsService(prisma, createSessionService())

    const result = await service.importLocalState('user-2', {
      mode: 'merge',
      accounts: [identicalLocal, partnerMain],
      history: [cloudHistory, localHistory]
    })

    expect(result.outcome).toBe('merged')
    expect(result.state.version).toBe(3)
    expect(result.state.accounts.map(a => ({ id: a.id, name: a.name }))).toEqual([
      { id: 'cloud-1', name: '大号' },
      { id: 'local-2', name: '大号（本机）' }
    ])
    expect(result.state.history.map(entry => entry.id)).toEqual(['h-2', 'h-1'])
  })
})

function createSessionService (householdId: string | null = 'household-1') {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue(
      householdId ? { householdId, role: 'owner' } : null
    )
  } as unknown as CurrentSessionService
}

function createAccount (overrides: Partial<SkyWingAccountDto> = {}): SkyWingAccountDto {
  return {
    id: overrides.id ?? 'account-1',
    name: overrides.name ?? '大号',
    baseWings: overrides.baseWings ?? 120,
    collectedChildIds: overrides.collectedChildIds ?? [],
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000
  }
}

function createHistoryEntry (overrides: Partial<SkyWingHistoryEntryDto> = {}): SkyWingHistoryEntryDto {
  return {
    id: overrides.id ?? 'history-1',
    kind: overrides.kind ?? 'run',
    label: overrides.label ?? '大号 记一笔 +7 翼',
    createdAt: overrides.createdAt ?? 1000,
    accounts: overrides.accounts ?? [createAccount()]
  }
}

function createStateRecord (overrides: {
  version?: number
  accounts?: SkyWingAccountDto[]
  history?: SkyWingHistoryEntryDto[]
} = {}) {
  return {
    id: 'sky-state-1',
    householdId: 'household-1',
    accounts: overrides.accounts ?? [],
    history: overrides.history ?? [],
    version: overrides.version ?? 1,
    lastUpdatedByUserId: 'user-1',
    lastUpdatedByUser: { id: 'user-1', nickname: '月牙' },
    createdAt: new Date('2026-12-05T00:00:00.000Z'),
    updatedAt: new Date('2026-12-05T00:00:00.000Z')
  }
}
