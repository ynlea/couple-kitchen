import { PlatformAuditService } from '../src/admin/platform-audit.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('PlatformAuditService', () => {
  const createdAt = new Date('2026-07-01T00:00:00.000Z')
  const later = new Date('2026-07-10T00:00:00.000Z')

  function buildLog (overrides: Partial<{
    id: string
    createdAt: Date
    action: string
    fromValue: string | null
    toValue: string | null
    ip: string | null
    userAgent: string | null
    actor: { id: string; nickname: string | null; email: string | null }
    target: { id: string; nickname: string | null; email: string | null } | null
  }> = {}) {
    const target =
      overrides.target === undefined
        ? {
            id: 'target-1',
            nickname: 'Target',
            email: 'target@example.com'
          }
        : overrides.target
    return {
      id: overrides.id ?? 'log-1',
      createdAt: overrides.createdAt ?? createdAt,
      action: overrides.action ?? 'grant_platform_admin',
      fromValue: overrides.fromValue ?? 'none',
      toValue: overrides.toValue ?? 'admin',
      ip: overrides.ip ?? '127.0.0.1',
      userAgent: overrides.userAgent ?? 'test-agent',
      actorUser: overrides.actor ?? {
        id: 'actor-1',
        nickname: 'Actor',
        email: 'actor@example.com'
      },
      targetUser: target
    }
  }

  it('lists logs with empty filter and pagination defaults', async () => {
    const findMany = jest.fn().mockResolvedValue([buildLog()])
    const count = jest.fn().mockResolvedValue(1)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    const result = await service.listLogs({})

    expect(count).toHaveBeenCalledWith({ where: {} })
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {},
      orderBy: { createdAt: 'desc' },
      skip: 0,
      take: 20
    }))
    expect(result).toMatchObject({
      total: 1,
      page: 1,
      pageSize: 20
    })
    expect(result.items[0]).toMatchObject({
      id: 'log-1',
      action: 'grant_platform_admin',
      actor: { id: 'actor-1', nickname: 'Actor' },
      target: { id: 'target-1', email: 'target@example.com' },
      createdAt: createdAt.toISOString(),
      ip: '127.0.0.1',
      userAgent: 'test-agent'
    })
  })

  it('combines actor / target / action filters', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const count = jest.fn().mockResolvedValue(0)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    await service.listLogs({
      actorUserId: 'actor-1',
      targetUserId: 'target-1',
      action: 'revoke_platform_admin'
    })

    expect(count).toHaveBeenCalledWith({
      where: {
        actorUserId: 'actor-1',
        targetUserId: 'target-1',
        action: 'revoke_platform_admin'
      }
    })
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        actorUserId: 'actor-1',
        targetUserId: 'target-1',
        action: 'revoke_platform_admin'
      }
    }))
  })

  it('applies createdAt range from from/to', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const count = jest.fn().mockResolvedValue(0)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    await service.listLogs({
      from: '2026-07-01T00:00:00.000Z',
      to: '2026-07-15T00:00:00.000Z'
    })

    const from = new Date('2026-07-01T00:00:00.000Z')
    const to = new Date('2026-07-15T00:00:00.000Z')

    expect(count).toHaveBeenCalledWith({
      where: { createdAt: { gte: from, lte: to } }
    })
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { createdAt: { gte: from, lte: to } }
    }))
  })

  it('paginates using page and pageSize', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const count = jest.fn().mockResolvedValue(50)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    await service.listLogs({ page: 3, pageSize: 10 })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20,
      take: 10
    }))
  })

  it('returns empty result without error', async () => {
    const findMany = jest.fn().mockResolvedValue([])
    const count = jest.fn().mockResolvedValue(0)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    const result = await service.listLogs({ action: 'force_unbind_email' })

    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20
    })
  })

  it('orders by createdAt desc and exposes null target', async () => {
    const findMany = jest.fn().mockResolvedValue([
      buildLog({ id: 'log-2', createdAt: later, target: null, action: 'force_unbind_email' })
    ])
    const count = jest.fn().mockResolvedValue(1)
    const prisma = {
      platformAdminAuditLog: { count, findMany }
    } as unknown as PrismaService

    const service = new PlatformAuditService(prisma)
    const result = await service.listLogs({ action: 'force_unbind_email' })

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: { createdAt: 'desc' }
    }))
    expect(result.items[0].target).toBeNull()
    expect(result.items[0].actor).toEqual({
      id: 'actor-1',
      nickname: 'Actor',
      email: 'actor@example.com'
    })
  })
})