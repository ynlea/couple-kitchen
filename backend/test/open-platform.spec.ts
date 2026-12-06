import { BadRequestException, UnauthorizedException } from '@nestjs/common'
import { Buffer } from 'node:buffer'
import { NotificationPreferencesService } from '../src/notifications/notification-preferences.service'
import { NotificationsService } from '../src/notifications/notifications.service'
import { OpenApiKeyGuard } from '../src/open-platform/guards/open-api-key.guard'
import { OpenPlatformAgentController } from '../src/open-platform/open-platform-agent.controller'
import { OpenPlatformKeyService } from '../src/open-platform/open-platform-key.service'
import { OpenPlatformQueryService } from '../src/open-platform/open-platform-query.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

const originalEnv = { ...process.env }

describe('OpenPlatformKeyService', () => {
  afterEach(() => {
    process.env = { ...originalEnv }
    jest.useRealTimers()
  })

  it('creates a scoped Bearer API key and returns plaintext only in create response', async () => {
    process.env.OPEN_API_KEY_PEPPER = 'test-pepper'
    const createdAt = new Date('2026-07-10T08:00:00.000Z')
    const prisma = {
      householdMember: { findUnique: jest.fn().mockResolvedValue({ user: { nickname: 'Member' } }) },
      openApiKey: {
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({
          id: 'key-1',
          ...data,
          isActive: true,
          lastUsedAt: null,
          revokedAt: null,
          createdAt,
          updatedAt: createdAt
        }))
      }
    } as unknown as PrismaService
    const service = new OpenPlatformKeyService(prisma)

    const result = await service.createKey('household-1', 'user-1', {
      name: 'Daily Agent',
      scopes: ['health-cycle:read']
    })

    expect(result.openApiKey).toMatch(/^ck_live_[a-f0-9]{12}_[A-Za-z0-9_-]+$/)
    expect(result).toEqual(expect.objectContaining({
      id: 'key-1',
      name: 'Daily Agent',
      scopes: ['health-cycle:read'],
      lastUsedAt: null
    }))
    expect(result.keyPrefix).toBe(result.openApiKey.split('_').slice(0, 3).join('_'))
    expect(prisma.openApiKey.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        householdId: 'household-1',
        ownerUserId: 'user-1',
        name: 'Daily Agent',
        keyPrefix: result.keyPrefix,
        scopes: ['health-cycle:read']
      }),
      include: { owner: { select: { nickname: true } } }
    })
    expect(prisma.openApiKey.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        secretHash: expect.not.stringContaining(result.openApiKey)
      }),
      include: { owner: { select: { nickname: true } } }
    })
  })

  it('authenticates a valid Bearer API key and updates lastUsedAt', async () => {
    process.env.OPEN_API_KEY_PEPPER = 'test-pepper'
    const records = new Map<string, Record<string, unknown>>()
    const prisma = {
      householdMember: { findUnique: jest.fn().mockResolvedValue({ userId: 'user-1', user: { nickname: 'Member' } }) },
      openApiKey: {
        create: jest.fn().mockImplementation(({ data }) => {
          const record = {
            id: 'key-1',
            ...data,
            isActive: true,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: new Date('2026-07-10T08:00:00.000Z'),
            updatedAt: new Date('2026-07-10T08:00:00.000Z')
          }
          records.set(data.keyPrefix, record)
          return Promise.resolve(record)
        }),
        findUnique: jest.fn().mockImplementation(({ where }) => {
          return Promise.resolve(records.get(where.keyPrefix) ?? null)
        }),
        update: jest.fn().mockResolvedValue({})
      }
    } as unknown as PrismaService
    const service = new OpenPlatformKeyService(prisma)
    const created = await service.createKey('household-1', 'user-1', {
      name: 'Daily Agent'
    })

    const result = await service.authenticate(created.openApiKey)

    expect(result).toEqual({
      keyId: 'key-1',
      householdId: 'household-1',
      ownerUserId: 'user-1',
      keyPrefix: created.keyPrefix,
      scopes: ['health-cycle:read']
    })
    expect(prisma.openApiKey.update).toHaveBeenCalledWith({
      where: { id: 'key-1' },
      data: { lastUsedAt: expect.any(Date) }
    })
  })

  it('rejects malformed, unknown, and revoked API keys', async () => {
    process.env.OPEN_API_KEY_PEPPER = 'test-pepper'
    const prisma = {
      openApiKey: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'key-1',
          householdId: 'household-1',
          keyPrefix: 'ck_live_123456789abc',
          secretHash: 'not-the-received-hash',
          scopes: ['health-cycle:read'],
          isActive: false,
          revokedAt: new Date()
        }),
        update: jest.fn()
      }
    } as unknown as PrismaService
    const service = new OpenPlatformKeyService(prisma)

    await expect(service.authenticate('bad-key')).rejects.toBeInstanceOf(UnauthorizedException)
    await expect(service.authenticate('ck_live_123456789abc_secret')).rejects.toBeInstanceOf(UnauthorizedException)
    expect(prisma.openApiKey.update).not.toHaveBeenCalled()
  })

  it('rejects invalid scopes during key creation', async () => {
    const service = new OpenPlatformKeyService({ householdMember: { findUnique: jest.fn() } } as unknown as PrismaService)

    await expect(service.createKey('household-1', 'user-1', {
      name: 'Daily Agent',
      scopes: ['admin:write']
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('accepts MCP kitchen and shopping-list scopes during key creation', async () => {
    process.env.OPEN_API_KEY_PEPPER = 'test-pepper'
    const createdAt = new Date('2026-12-05T15:00:00.000Z')
    const prisma = {
      householdMember: { findUnique: jest.fn().mockResolvedValue({ user: { nickname: 'Chef' } }) },
      openApiKey: {
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({
          id: 'key-mcp',
          ...data,
          lastUsedAt: null,
          createdAt,
          updatedAt: createdAt
        }))
      }
    } as unknown as PrismaService
    const service = new OpenPlatformKeyService(prisma)
    const kitchenScopes = ['menu:read', 'menu:write', 'recipe:read', 'recipe:write', 'shopping-list:read', 'shopping-list:write']

    const created = await service.createKey('household-1', 'user-1', {
      name: 'Kitchen MCP',
      scopes: kitchenScopes
    })

    expect(created.scopes).toEqual(kitchenScopes)
    expect(service.hasAllScopes({
      keyId: created.id,
      householdId: 'household-1',
      ownerUserId: 'user-1',
      keyPrefix: created.keyPrefix,
      scopes: created.scopes
    }, ['recipe:read', 'recipe:write'])).toBe(true)
  })

  it('allows selecting all 12 scopes without cap and updating an existing key in place', async () => {
    process.env.OPEN_API_KEY_PEPPER = 'test-pepper'
    const now = new Date('2026-12-06T00:00:00.000Z')
    const all12Scopes = [
      'health-cycle:read',
      'household:summary:read',
      'menu:read',
      'menu:write',
      'recipe:read',
      'recipe:write',
      'shopping-list:read',
      'shopping-list:write',
      'orders:read',
      'reviews:read',
      'medicines:read',
      'work-task:notify'
    ]
    let storedRecord: Record<string, unknown> | null = null
    const prisma = {
      householdMember: { findUnique: jest.fn().mockResolvedValue({ user: { nickname: 'Chef' } }) },
      openApiKey: {
        create: jest.fn().mockImplementation(({ data }) => {
          storedRecord = {
            id: 'key-all',
            ...data,
            lastUsedAt: null,
            createdAt: now,
            updatedAt: now,
            owner: { nickname: 'Chef' }
          }
          return Promise.resolve(storedRecord)
        }),
        findFirst: jest.fn().mockImplementation(() => Promise.resolve(storedRecord)),
        update: jest.fn().mockImplementation(({ data }) => {
          storedRecord = { ...storedRecord, ...data, updatedAt: now }
          return Promise.resolve(storedRecord)
        })
      }
    } as unknown as PrismaService

    const service = new OpenPlatformKeyService(prisma)
    const created = await service.createKey('household-1', 'user-1', {
      name: 'Full MCP',
      scopes: all12Scopes
    })
    expect(created.scopes).toHaveLength(12)

    const updated = await service.updateKey('household-1', 'user-1', 'key-all', {
      name: 'Readonly MCP',
      scopes: ['menu:read', 'recipe:read']
    })
    expect(updated.name).toBe('Readonly MCP')
    expect(updated.scopes).toEqual(['menu:read', 'recipe:read'])
    expect(updated.openApiKey).toBe(created.openApiKey)

    await expect(service.updateKey('household-1', 'user-1', 'key-all', {
      scopes: []
    })).rejects.toBeInstanceOf(BadRequestException)
  })
})

describe('OpenApiKeyGuard', () => {
  it('attaches the authenticated Open Platform client for a valid bearer key', async () => {
    const request = {
      headers: {
        authorization: 'Bearer ck_live_123456789abc_secret'
      }
    }
    const keyService = {
      authenticate: jest.fn().mockResolvedValue({
        keyId: 'key-1',
        householdId: 'household-1',
        scopes: ['health-cycle:read']
      })
    } as unknown as OpenPlatformKeyService
    const guard = new OpenApiKeyGuard(keyService)

    await expect(guard.canActivate(createExecutionContext(request))).resolves.toBe(true)
    expect(request).toEqual(expect.objectContaining({
      currentOpenClient: {
        keyId: 'key-1',
        householdId: 'household-1',
        scopes: ['health-cycle:read']
      }
    }))
  })

  it('rejects missing bearer credentials', async () => {
    const guard = new OpenApiKeyGuard({
      authenticate: jest.fn()
    } as unknown as OpenPlatformKeyService)

    await expect(guard.canActivate(createExecutionContext({
      headers: {}
    }))).rejects.toBeInstanceOf(UnauthorizedException)
  })
})

describe('OpenPlatformAgentController image upload', () => {
  it('uploads dish and recipe_step images with matching scope checks and records audit logs', async () => {
    const prisma = { openApiCallLog: { create: jest.fn().mockResolvedValue({}) } } as unknown as PrismaService
    const keyService = new OpenPlatformKeyService(prisma)
    const recordCallSpy = jest.spyOn(keyService, 'recordCall').mockResolvedValue()
    const uploadsService = {
      uploadHouseholdImage: jest.fn().mockResolvedValue({
        id: 'upload-1',
        bucket: 'couple-meal',
        objectKey: 'households/hh-1/dish-images/2026-12/a.png',
        url: 'https://assets.example.com/households/hh-1/dish-images/2026-12/a.png',
        contentType: 'image/png',
        size: 120,
        createdAt: '2026-12-06T00:00:00.000Z'
      })
    } as unknown as UploadsService

    const controller = new OpenPlatformAgentController(
      keyService,
      {} as OpenPlatformQueryService,
      {} as NotificationsService,
      {} as NotificationPreferencesService,
      uploadsService
    )
    const file = {
      buffer: Buffer.from('png'),
      mimetype: 'image/png',
      originalname: 'dish.png',
      size: 3
    }

    const uploaded = await controller.uploadImage(
      {
        keyId: 'key-1',
        householdId: 'hh-1',
        ownerUserId: 'user-1',
        keyPrefix: 'ck_live_123456789abc',
        scopes: ['menu:write']
      },
      file,
      'dish',
      undefined
    )
    expect(uploaded.objectKey).toBe('households/hh-1/dish-images/2026-12/a.png')
    expect(uploadsService.uploadHouseholdImage).toHaveBeenCalledWith({
      householdId: 'hh-1',
      ownerUserId: 'user-1',
      purpose: 'dish',
      file
    })
    expect(recordCallSpy).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST',
      path: '/api/v1/open/agent/uploads/image',
      statusCode: 201
    }))

    await expect(controller.uploadImage(
      {
        keyId: 'key-1',
        householdId: 'hh-1',
        ownerUserId: 'user-1',
        keyPrefix: 'ck_live_123456789abc',
        scopes: ['menu:write']
      },
      file,
      'recipe_step',
      undefined
    )).rejects.toBeInstanceOf(UnauthorizedException)

    await expect(controller.uploadImage(
      {
        keyId: 'key-1',
        householdId: 'hh-1',
        ownerUserId: 'user-1',
        keyPrefix: 'ck_live_123456789abc',
        scopes: ['menu:write']
      },
      file,
      'avatar',
      undefined
    )).rejects.toBeInstanceOf(BadRequestException)
  })
})

function createExecutionContext (request: unknown) {
  return {
    switchToHttp: () => ({
      getRequest: () => request
    })
  } as never
}
