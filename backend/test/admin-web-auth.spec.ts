import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { PlatformRole, WebLoginTicketStatus } from '@prisma/client'
import { AdminAuthService } from '../src/admin/admin-auth.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { WebAdminAuthGuard } from '../src/auth/guards/web-admin-auth.guard'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { PasswordService } from '../src/auth/password.service'
import { AttemptStore } from '../src/common/throttling/attempt.store'
import { PrismaService } from '../src/prisma/prisma.service'

describe('Web user authentication', () => {
  const passwordService = new PasswordService()

  it('hashes and verifies passwords without storing plaintext', () => {
    const hash = passwordService.hashPassword('secret-pass')

    expect(hash).not.toContain('secret-pass')
    expect(passwordService.verifyPassword('secret-pass', hash)).toBe(true)
    expect(passwordService.verifyPassword('wrong-pass', hash)).toBe(false)
  })

  it('logs in with email and password when the user has a household', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          passwordHash: passwordService.hashPassword('secret-pass'),
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null
        })
      },
      householdMember: {
        findFirst: jest.fn().mockResolvedValue({
          role: 'owner',
          household: {
            id: 'household-1',
            name: 'Our Home',
            inviteCode: 'ABC123'
          }
        })
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      signWebUserToken: jest.fn().mockReturnValue('web-token')
    } as unknown as JwtTokenService
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService, new AttemptStore())

    const result = await service.loginWithEmail({
      email: 'owner@example.com',
      password: 'secret-pass'
    })

    expect(result).toEqual({
      accessToken: 'web-token',
      user: {
        id: 'user-1',
        nickname: 'Owner',
        avatarUrl: null,
        email: 'owner@example.com'
      },
      household: {
        id: 'household-1',
        name: 'Our Home',
        inviteCode: 'ABC123',
        role: 'owner'
      },
      platformRole: PlatformRole.none
    })
    expect(jwtTokenService.signWebUserToken).toHaveBeenCalledWith({
      sub: 'user-1',
      openid: 'openid-1'
    })
  })

  it('rejects email login without household membership', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          passwordHash: passwordService.hashPassword('secret-pass'),
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null
        })
      },
      householdMember: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {
      signWebUserToken: jest.fn()
    } as unknown as JwtTokenService, passwordService, new AttemptStore())

    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'secret-pass'
    })).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('rejects invalid email credentials', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          passwordHash: passwordService.hashPassword('secret-pass'),
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null
        })
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {} as JwtTokenService, passwordService, new AttemptStore())

    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'wrong'
    })).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('rejects email login when web login is disabled', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          passwordHash: passwordService.hashPassword('secret-pass'),
          platformRole: PlatformRole.none,
          webLoginDisabledAt: new Date('2026-07-14T00:00:00.000Z')
        })
      },
      householdMember: {
        findFirst: jest.fn()
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      signWebUserToken: jest.fn()
    } as unknown as JwtTokenService
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService, new AttemptStore())

    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'secret-pass'
    })).rejects.toBeInstanceOf(UnauthorizedException)
    expect(prisma.householdMember.findFirst).not.toHaveBeenCalled()
    expect(jwtTokenService.signWebUserToken).not.toHaveBeenCalled()
  })

  it('confirms login tickets for household members and rejects users without household', async () => {
    const prisma = {
      webLoginTicket: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ticket-1',
          status: WebLoginTicketStatus.pending,
          expiresAt: new Date(Date.now() + 60_000)
        }),
        update: jest.fn().mockResolvedValue({})
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: null,
          platformRole: PlatformRole.none,
          webLoginDisabledAt: null
        })
      },
      householdMember: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({
            role: 'owner',
            household: {
              id: 'household-1',
              name: 'Our Home',
              inviteCode: 'ABC123'
            }
          })
          .mockResolvedValueOnce(null)
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      signWebUserToken: jest.fn().mockReturnValue('web-token')
    } as unknown as JwtTokenService
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService, new AttemptStore())

    await expect(service.confirmLoginTicket('ticket-1', 'user-1')).resolves.toEqual({
      ticketId: 'ticket-1',
      status: 'confirmed'
    })

    await expect(service.confirmLoginTicket('ticket-1', 'user-1')).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('rejects login ticket confirmation when web login is disabled', async () => {
    const prisma = {
      webLoginTicket: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ticket-1',
          status: WebLoginTicketStatus.pending,
          expiresAt: new Date(Date.now() + 60_000)
        }),
        update: jest.fn().mockResolvedValue({})
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: null,
          platformRole: PlatformRole.none,
          webLoginDisabledAt: new Date('2026-07-14T00:00:00.000Z')
        })
      },
      householdMember: {
        findFirst: jest.fn()
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      signWebUserToken: jest.fn()
    } as unknown as JwtTokenService
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService, new AttemptStore())

    await expect(service.confirmLoginTicket('ticket-1', 'user-1')).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.webLoginTicket.update).toHaveBeenCalledWith({
      where: { id: 'ticket-1' },
      data: {
        status: WebLoginTicketStatus.rejected,
        rejectReason: '该账号的 Web 登录已被禁用',
        confirmedByUserId: 'user-1',
        confirmedAt: expect.any(Date)
      }
    })
    expect(prisma.householdMember.findFirst).not.toHaveBeenCalled()
    expect(jwtTokenService.signWebUserToken).not.toHaveBeenCalled()
  })

  it('rejects getSession when web login is disabled', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          platformRole: PlatformRole.none,
          webLoginDisabledAt: new Date('2026-07-14T00:00:00.000Z')
        })
      },
      householdMember: {
        findFirst: jest.fn()
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {} as JwtTokenService, passwordService, new AttemptStore())

    await expect(service.getSession('user-1')).rejects.toBeInstanceOf(UnauthorizedException)
    expect(prisma.householdMember.findFirst).not.toHaveBeenCalled()
  })

  it('rejects WebAdminAuthGuard when web login is disabled', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          platformRole: PlatformRole.admin,
          webLoginDisabledAt: new Date('2026-07-14T00:00:00.000Z'),
          memberships: [{ householdId: 'household-1' }]
        })
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      verifyAdminBearerToken: jest.fn().mockReturnValue({
        type: 'web-user',
        sub: 'user-1',
        openid: 'openid-1'
      })
    } as unknown as JwtTokenService
    const guard = new WebAdminAuthGuard(jwtTokenService, prisma)
    const request = {
      headers: { authorization: 'Bearer web-token' },
      currentAdmin: undefined
    }
    const context = {
      switchToHttp: () => ({
        getRequest: () => request
      })
    }

    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(UnauthorizedException)
    expect(request.currentAdmin).toBeUndefined()
  })

  it('allows miniapp access token through WebAdminAuthGuard even when web login is disabled', async () => {
    const prevSecret = process.env.JWT_SECRET
    process.env.JWT_SECRET = 'test-dual-token-secret'
    try {
      const jwtTokenService = new JwtTokenService()
      const miniappToken = jwtTokenService.signAccessToken({
        sub: 'user-1',
        openid: 'openid-1'
      })
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'user-1',
            wechatOpenid: 'openid-1',
            nickname: 'Owner',
            avatarUrl: null,
            email: 'owner@example.com',
            platformRole: PlatformRole.admin,
            webLoginDisabledAt: new Date('2026-07-14T00:00:00.000Z'),
            memberships: [{ householdId: 'household-1' }]
          })
        }
      } as unknown as PrismaService
      const guard = new WebAdminAuthGuard(jwtTokenService, prisma)
      const request = {
        headers: { authorization: `Bearer ${miniappToken}` },
        currentAdmin: undefined as unknown
      }
      const context = {
        switchToHttp: () => ({
          getRequest: () => request
        })
      }

      await expect(guard.canActivate(context as never)).resolves.toBe(true)
      expect(request.currentAdmin).toEqual({
        id: 'user-1',
        householdId: 'household-1',
        platformRole: PlatformRole.admin,
        nickname: 'Owner',
        avatarUrl: null,
        email: 'owner@example.com'
      })
    } finally {
      process.env.JWT_SECRET = prevSecret
    }
  })

  it('returns resolved platformRole in CurrentSessionService session summary', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-admin',
          wechatOpenid: 'openid-admin',
          nickname: 'Admin',
          avatarUrl: null,
          email: 'admin@example.com',
          emailVerifiedAt: null,
          platformRole: PlatformRole.admin,
          memberships: []
        })
      }
    } as unknown as PrismaService
    const service = new CurrentSessionService(prisma)

    const session = await service.getSessionForUserId('user-admin')
    expect(session.user.platformRole).toBe(PlatformRole.admin)
  })

  it('returns platform overview metrics', async () => {
    const prisma = {
      user: {
        count: jest.fn()
          .mockResolvedValueOnce(12)
          .mockResolvedValueOnce(3)
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(2)
      },
      household: {
        count: jest.fn()
          .mockResolvedValueOnce(5)
          .mockResolvedValueOnce(1)
      },
      householdMember: {
        count: jest.fn().mockResolvedValue(8)
      },
      order: {
        count: jest.fn().mockResolvedValue(9),
        groupBy: jest.fn().mockResolvedValue([
          { householdId: 'hh-1' },
          { householdId: 'hh-2' },
          { householdId: 'hh-3' }
        ])
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {} as JwtTokenService, passwordService, new AttemptStore())

    await expect(service.getPlatformOverview()).resolves.toEqual({
      userCount: 12,
      householdCount: 5,
      membershipCount: 8,
      recentUsers: 3,
      recentHouseholds: 1,
      boundEmailUserCount: 4,
      dbAdminCount: 2,
      recentOrderCount: 9,
      recentActiveHouseholdCount: 3,
      windowDays: 7
    })
  })
})
