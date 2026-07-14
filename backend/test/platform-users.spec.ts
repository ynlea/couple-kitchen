import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { PlatformRole } from '@prisma/client'
import { PlatformUsersService } from '../src/admin/platform-users.service'
import { EmailAccountService } from '../src/auth/email-account.service'
import { PrismaService } from '../src/prisma/prisma.service'

function createEmailAccountMock (
  overrides: Partial<EmailAccountService> = {}
): EmailAccountService {
  return {
    sendResetPasswordCode: jest.fn().mockResolvedValue({ expiresInSeconds: 300 }),
    ...overrides
  } as unknown as EmailAccountService
}

function createService (
  prisma: PrismaService,
  emailAccount: EmailAccountService = createEmailAccountMock()
): PlatformUsersService {
  return new PlatformUsersService(prisma, emailAccount)
}

describe('PlatformUsersService', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
    delete process.env.PLATFORM_ADMIN_USER_IDS
    delete process.env.PLATFORM_ADMIN_OPENIDS
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('lists users with effective role and pagination', async () => {
    process.env.PLATFORM_ADMIN_USER_IDS = 'user-whitelist'
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const disabledAt = new Date('2026-07-10T00:00:00.000Z')
    const prisma = {
      user: {
        count: jest.fn().mockResolvedValue(2),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'user-admin',
            wechatOpenid: 'openid-admin',
            nickname: 'Admin',
            email: 'admin@example.com',
            platformRole: PlatformRole.admin,
            webLoginDisabledAt: null,
            createdAt,
            memberships: [{ household: { id: 'hh-1', name: 'Home A' } }]
          },
          {
            id: 'user-whitelist',
            wechatOpenid: 'openid-wl',
            nickname: 'Whitelist',
            email: null,
            platformRole: PlatformRole.none,
            webLoginDisabledAt: disabledAt,
            createdAt,
            memberships: []
          }
        ])
      }
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.listUsers({ query: 'ad', page: 1, pageSize: 20 })

    expect(prisma.user.count).toHaveBeenCalled()
    expect(prisma.user.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 0,
      take: 20
    }))
    expect(result.total).toBe(2)
    expect(result.items[0]).toMatchObject({
      id: 'user-admin',
      platformRole: PlatformRole.admin,
      effectivePlatformRole: PlatformRole.admin,
      revocable: true,
      webLoginDisabledAt: null,
      household: { id: 'hh-1', name: 'Home A' }
    })
    expect(result.items[1]).toMatchObject({
      id: 'user-whitelist',
      platformRole: PlatformRole.none,
      effectivePlatformRole: PlatformRole.admin,
      revocable: false,
      webLoginDisabledAt: disabledAt.toISOString(),
      household: null
    })
  })

  it('grants platform admin and writes audit log', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const updatedUser = {
      id: 'user-2',
      wechatOpenid: 'openid-2',
      nickname: 'Target',
      email: 'target@example.com',
      platformRole: PlatformRole.admin,
      webLoginDisabledAt: null,
      createdAt,
      memberships: []
    }
    const tx = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser)
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' })
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx))
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.setPlatformRole('actor-1', 'user-2', PlatformRole.admin, {
      ip: '127.0.0.1',
      userAgent: 'jest'
    })

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { platformRole: PlatformRole.admin },
      select: expect.any(Object)
    })
    expect(tx.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorUserId: 'actor-1',
        targetUserId: 'user-2',
        action: 'grant_platform_admin',
        fromValue: PlatformRole.none,
        toValue: PlatformRole.admin,
        ip: '127.0.0.1',
        userAgent: 'jest'
      }
    })
    expect(result.user.platformRole).toBe(PlatformRole.admin)
  })

  it('revokes platform admin and writes audit log', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const updatedUser = {
      id: 'user-2',
      wechatOpenid: 'openid-2',
      nickname: 'Target',
      email: 'target@example.com',
      platformRole: PlatformRole.none,
      webLoginDisabledAt: null,
      createdAt,
      memberships: []
    }
    const tx = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser)
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-2' })
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.admin,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx))
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.setPlatformRole('actor-1', 'user-2', PlatformRole.none)

    expect(tx.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'revoke_platform_admin',
        fromValue: PlatformRole.admin,
        toValue: PlatformRole.none
      })
    })
    expect(result.user.platformRole).toBe(PlatformRole.none)
  })

  it('blocks self revoke', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn()
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.setPlatformRole('user-1', 'user-1', PlatformRole.none)
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('throws when target user is missing', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.setPlatformRole('actor-1', 'missing', PlatformRole.admin)
    ).rejects.toBeInstanceOf(NotFoundException)
  })

  it('is a no-op when role is already set', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: null,
          platformRole: PlatformRole.admin,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    const result = await service.setPlatformRole('actor-1', 'user-2', PlatformRole.admin)
    expect(result.user.platformRole).toBe(PlatformRole.admin)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('disables web login and writes audit log', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const disabledAt = new Date('2026-07-14T12:00:00.000Z')
    const updatedUser = {
      id: 'user-2',
      wechatOpenid: 'openid-2',
      nickname: 'Target',
      email: 'target@example.com',
      platformRole: PlatformRole.none,
      webLoginDisabledAt: disabledAt,
      createdAt,
      memberships: []
    }
    const tx = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser)
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-web-1' })
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx))
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.setWebLogin('actor-1', 'user-2', true, {
      ip: '127.0.0.1',
      userAgent: 'jest'
    })

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { webLoginDisabledAt: expect.any(Date) },
      select: expect.any(Object)
    })
    expect(tx.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorUserId: 'actor-1',
        targetUserId: 'user-2',
        action: 'disable_web_login',
        fromValue: 'enabled',
        toValue: 'disabled',
        ip: '127.0.0.1',
        userAgent: 'jest'
      }
    })
    expect(result.user.webLoginDisabledAt).toBe(disabledAt.toISOString())
  })

  it('enables web login and writes audit log', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const disabledAt = new Date('2026-07-14T12:00:00.000Z')
    const updatedUser = {
      id: 'user-2',
      wechatOpenid: 'openid-2',
      nickname: 'Target',
      email: 'target@example.com',
      platformRole: PlatformRole.none,
      webLoginDisabledAt: null,
      createdAt,
      memberships: []
    }
    const tx = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser)
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-web-2' })
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: disabledAt,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx))
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.setWebLogin('actor-1', 'user-2', false)

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { webLoginDisabledAt: null },
      select: expect.any(Object)
    })
    expect(tx.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'enable_web_login',
        fromValue: 'disabled',
        toValue: 'enabled'
      })
    })
    expect(result.user.webLoginDisabledAt).toBeNull()
  })

  it('blocks self web login disable', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn()
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.setWebLogin('user-1', 'user-1', true)
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('is a no-op when web login state is already set', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const disabledAt = new Date('2026-07-14T12:00:00.000Z')
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: null,
          platformRole: PlatformRole.none,
          webLoginDisabledAt: disabledAt,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    const result = await service.setWebLogin('actor-1', 'user-2', true)
    expect(result.user.webLoginDisabledAt).toBe(disabledAt.toISOString())
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('triggers password reset email and writes audit log', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const sendResetPasswordCode = jest.fn().mockResolvedValue({ expiresInSeconds: 300 })
    const emailAccount = createEmailAccountMock({ sendResetPasswordCode })
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-reset-1' })
      }
    } as unknown as PrismaService

    const service = createService(prisma, emailAccount)
    const result = await service.triggerPasswordReset('actor-1', 'user-2', {
      ip: '127.0.0.1',
      userAgent: 'jest'
    })

    expect(sendResetPasswordCode).toHaveBeenCalledWith('target@example.com')
    expect(prisma.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorUserId: 'actor-1',
        targetUserId: 'user-2',
        action: 'trigger_password_reset',
        fromValue: 'target@example.com',
        toValue: 'target@example.com',
        ip: '127.0.0.1',
        userAgent: 'jest'
      }
    })
    expect(result).toEqual({ ok: true, expiresInSeconds: 300 })
  })

  it('blocks self password reset', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn()
      },
      platformAdminAuditLog: {
        create: jest.fn()
      }
    } as unknown as PrismaService
    const emailAccount = createEmailAccountMock()
    const service = createService(prisma, emailAccount)

    await expect(
      service.triggerPasswordReset('user-1', 'user-1')
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(emailAccount.sendResetPasswordCode).not.toHaveBeenCalled()
  })

  it('rejects password reset when target has no email', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: null,
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      platformAdminAuditLog: {
        create: jest.fn()
      }
    } as unknown as PrismaService
    const emailAccount = createEmailAccountMock()
    const service = createService(prisma, emailAccount)

    await expect(
      service.triggerPasswordReset('actor-1', 'user-2')
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(emailAccount.sendResetPasswordCode).not.toHaveBeenCalled()
    expect(prisma.platformAdminAuditLog.create).not.toHaveBeenCalled()
  })

  it('force unbinds email, clears password fields, and writes audit', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const updatedUser = {
      id: 'user-2',
      wechatOpenid: 'openid-2',
      nickname: 'Target',
      email: null,
      platformRole: PlatformRole.none,
      webLoginDisabledAt: null,
      createdAt,
      memberships: []
    }
    const tx = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser)
      },
      platformAdminAuditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-unbind-1' })
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx))
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.forceUnbindEmail(
      'actor-1',
      'user-2',
      '  Target@Example.com  ',
      { ip: '10.0.0.1', userAgent: 'jest' }
    )

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: {
        email: null,
        emailVerifiedAt: null,
        passwordHash: null
      },
      select: expect.any(Object)
    })
    expect(tx.platformAdminAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorUserId: 'actor-1',
        targetUserId: 'user-2',
        action: 'force_unbind_email',
        fromValue: 'target@example.com',
        toValue: null,
        ip: '10.0.0.1',
        userAgent: 'jest'
      }
    })
    expect(result.user.email).toBeNull()
  })

  it('blocks self force unbind email', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn()
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.forceUnbindEmail('user-1', 'user-1', 'self@example.com')
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('rejects force unbind when confirmEmail mismatches', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: 'target@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.forceUnbindEmail('actor-1', 'user-2', 'other@example.com')
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects force unbind when target has no email', async () => {
    const createdAt = new Date('2026-07-01T00:00:00.000Z')
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'openid-2',
          nickname: 'Target',
          email: null,
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null,
          createdAt,
          memberships: []
        })
      },
      $transaction: jest.fn()
    } as unknown as PrismaService
    const service = createService(prisma)

    await expect(
      service.forceUnbindEmail('actor-1', 'user-2', 'any@example.com')
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
