import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { PlatformRole, WebLoginTicketStatus } from '@prisma/client'
import { AdminAuthService } from '../src/admin/admin-auth.service'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { PasswordService } from '../src/auth/password.service'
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
          platformRole: PlatformRole.none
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
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService)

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
          platformRole: PlatformRole.none
        })
      },
      householdMember: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {
      signWebUserToken: jest.fn()
    } as unknown as JwtTokenService, passwordService)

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
          platformRole: PlatformRole.none
        })
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, {} as JwtTokenService, passwordService)

    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'wrong'
    })).rejects.toBeInstanceOf(UnauthorizedException)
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
          platformRole: PlatformRole.none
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
    const service = new AdminAuthService(prisma, jwtTokenService, passwordService)

    await expect(service.confirmLoginTicket('ticket-1', 'user-1')).resolves.toEqual({
      ticketId: 'ticket-1',
      status: 'confirmed'
    })

    await expect(service.confirmLoginTicket('ticket-1', 'user-1')).rejects.toBeInstanceOf(ForbiddenException)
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
    const service = new AdminAuthService(prisma, {} as JwtTokenService, passwordService)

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
