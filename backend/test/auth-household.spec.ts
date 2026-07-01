import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { ExecutionContext } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { AuthService } from '../src/auth/auth.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { AuthenticatedRequest } from '../src/auth/types/authenticated-request'
import { WechatAuthClientService } from '../src/auth/wechat-auth-client.service'
import { HouseholdsService } from '../src/households/households.service'
import { PrismaService } from '../src/prisma/prisma.service'

const originalEnv = { ...process.env }

describe('AuthService', () => {
  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it('uses local mock openid without calling WeChat', async () => {
    process.env.AUTH_MOCK_LOGIN_ENABLED = 'true'
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'local-user-1',
          nickname: 'Local User',
          avatarUrl: null
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getSessionForUserId: jest.fn().mockResolvedValue({
        user: {
          id: 'user-1',
          nickname: 'Local User',
          avatarUrl: null
        },
        household: null
      })
    } as unknown as CurrentSessionService
    const jwtTokenService = {
      signAccessToken: jest.fn().mockReturnValue('access-token')
    } as unknown as JwtTokenService
    const wechatAuthClient = {
      exchangeCodeForOpenid: jest.fn()
    } as unknown as WechatAuthClientService
    const service = new AuthService(
      prisma,
      currentSessionService,
      jwtTokenService,
      wechatAuthClient
    )

    const result = await service.login({
      mockOpenid: 'local-user-1',
      nickname: 'Local User'
    })

    expect(result).toEqual({
      accessToken: 'access-token',
      user: {
        id: 'user-1',
        nickname: 'Local User',
        avatarUrl: null
      },
      household: null
    })
    expect(wechatAuthClient.exchangeCodeForOpenid).not.toHaveBeenCalled()
    expect(prisma.user.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { wechatOpenid: 'local-user-1' }
    }))
  })

  it('exchanges code through WeChat when mock login is disabled', async () => {
    process.env.AUTH_MOCK_LOGIN_ENABLED = 'false'
    const prisma = {
      user: {
        upsert: jest.fn().mockResolvedValue({
          id: 'user-2',
          wechatOpenid: 'wx-openid-2',
          nickname: null,
          avatarUrl: null
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getSessionForUserId: jest.fn().mockResolvedValue({
        user: {
          id: 'user-2',
          nickname: null,
          avatarUrl: null
        },
        household: null
      })
    } as unknown as CurrentSessionService
    const jwtTokenService = {
      signAccessToken: jest.fn().mockReturnValue('access-token')
    } as unknown as JwtTokenService
    const wechatAuthClient = {
      exchangeCodeForOpenid: jest.fn().mockResolvedValue('wx-openid-2')
    } as unknown as WechatAuthClientService
    const service = new AuthService(
      prisma,
      currentSessionService,
      jwtTokenService,
      wechatAuthClient
    )

    await service.login({ code: 'wx-code' })

    expect(wechatAuthClient.exchangeCodeForOpenid).toHaveBeenCalledWith('wx-code')
    expect(prisma.user.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { wechatOpenid: 'wx-openid-2' }
    }))
  })
})

describe('JwtAuthGuard', () => {
  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it('attaches the authenticated user for a valid bearer token', async () => {
    process.env.JWT_SECRET = 'test-secret'
    const jwtTokenService = new JwtTokenService()
    const token = jwtTokenService.signAccessToken({
      sub: 'user-1',
      openid: 'openid-1'
    })
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'User',
          avatarUrl: null
        })
      }
    } as unknown as PrismaService
    const request: AuthenticatedRequest = {
      headers: {
        authorization: `Bearer ${token}`
      }
    }
    const guard = new JwtAuthGuard(jwtTokenService, prisma)

    await expect(guard.canActivate(createExecutionContext(request))).resolves.toBe(true)
    expect(request.currentUser).toEqual({
      id: 'user-1',
      wechatOpenid: 'openid-1',
      nickname: 'User',
      avatarUrl: null
    })
  })

  it('rejects a request without a bearer token', async () => {
    const guard = new JwtAuthGuard(new JwtTokenService(), {
      user: {
        findUnique: jest.fn()
      }
    } as unknown as PrismaService)

    await expect(guard.canActivate(createExecutionContext({
      headers: {}
    }))).rejects.toBeInstanceOf(UnauthorizedException)
  })
})

describe('HouseholdsService', () => {
  it('creates an owner household for a user without membership', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123'
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getMembershipCountForUserId: jest.fn().mockResolvedValue(0)
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService)

    const result = await service.createHousehold('user-1', { name: 'Our Home' })

    expect(result).toEqual({
      id: 'household-1',
      name: 'Our Home',
      role: HouseholdRole.owner,
      inviteCode: 'ABC123'
    })
    expect(prisma.household.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Our Home',
        members: {
          create: {
            userId: 'user-1',
            role: HouseholdRole.owner
          }
        }
      })
    })
  })

  it('rejects creating a second household', async () => {
    const service = new HouseholdsService({} as PrismaService, {
      getMembershipCountForUserId: jest.fn().mockResolvedValue(1)
    } as unknown as CurrentSessionService)

    await expect(service.createHousehold('user-1', {})).rejects.toBeInstanceOf(ConflictException)
  })

  it('joins a household by invite code', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123'
        })
      },
      householdMember: {
        create: jest.fn().mockResolvedValue({
          id: 'membership-1'
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue(null)
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService)

    const result = await service.joinHousehold('user-2', { inviteCode: 'ABC123' })

    expect(result.role).toBe(HouseholdRole.member)
    expect(prisma.householdMember.create).toHaveBeenCalledWith({
      data: {
        householdId: 'household-1',
        userId: 'user-2',
        role: HouseholdRole.member
      }
    })
  })

  it('returns the current membership when joining the same household again', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123'
        })
      },
      householdMember: {
        create: jest.fn()
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.member
      })
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService)

    const result = await service.joinHousehold('user-2', { inviteCode: 'ABC123' })

    expect(result.role).toBe(HouseholdRole.member)
    expect(prisma.householdMember.create).not.toHaveBeenCalled()
  })

  it('rejects joining a second household', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-2',
          name: 'Other Home',
          inviteCode: 'XYZ789'
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.member
      })
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService)

    await expect(service.joinHousehold('user-2', { inviteCode: 'XYZ789' }))
      .rejects.toBeInstanceOf(ConflictException)
  })

  it('allows only owners to refresh invite codes', async () => {
    const service = new HouseholdsService({} as PrismaService, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.member
      })
    } as unknown as CurrentSessionService)

    await expect(service.refreshInviteCode('user-2')).rejects.toBeInstanceOf(ForbiddenException)
  })
})

function createExecutionContext (request: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request
    })
  } as unknown as ExecutionContext
}
