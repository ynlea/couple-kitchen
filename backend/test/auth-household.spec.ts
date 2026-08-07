import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { ExecutionContext } from '@nestjs/common'
import { DishReviewRating, HouseholdRole, OrderStatus } from '@prisma/client'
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

  it('updates only provided profile fields and returns session summary', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }),
        update: jest.fn().mockResolvedValue({
          id: 'user-1',
          nickname: '新昵称',
          avatarUrl: null
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getSessionForUserId: jest.fn().mockResolvedValue({
        user: {
          id: 'user-1',
          nickname: '新昵称',
          avatarUrl: null
        },
        household: null
      })
    } as unknown as CurrentSessionService
    const service = new AuthService(
      prisma,
      currentSessionService,
      {} as JwtTokenService,
      {} as WechatAuthClientService
    )

    const result = await service.updateProfile('user-1', {
      nickname: '  新昵称  '
    })

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        nickname: '新昵称'
      }
    })
    expect(result.user.nickname).toBe('新昵称')
  })

  it('rejects profile updates without nickname or avatarUrl', async () => {
    const service = new AuthService(
      {} as PrismaService,
      {} as CurrentSessionService,
      {} as JwtTokenService,
      {} as WechatAuthClientService
    )

    await expect(service.updateProfile('user-1', {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects whitespace-only nickname updates', async () => {
    const service = new AuthService(
      {} as PrismaService,
      {} as CurrentSessionService,
      {} as JwtTokenService,
      {} as WechatAuthClientService
    )

    await expect(service.updateProfile('user-1', {
      nickname: '   '
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('updates avatar only without touching nickname', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }),
        update: jest.fn().mockResolvedValue({
          id: 'user-1',
          nickname: '旧昵称',
          avatarUrl: 'https://assets.example/avatar.jpg'
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getSessionForUserId: jest.fn().mockResolvedValue({
        user: {
          id: 'user-1',
          nickname: '旧昵称',
          avatarUrl: 'https://assets.example/avatar.jpg'
        },
        household: null
      })
    } as unknown as CurrentSessionService
    const service = new AuthService(
      prisma,
      currentSessionService,
      {} as JwtTokenService,
      {} as WechatAuthClientService
    )

    await service.updateProfile('user-1', {
      avatarUrl: '  https://assets.example/avatar.jpg  '
    })

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        avatarUrl: 'https://assets.example/avatar.jpg'
      }
    })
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
          avatarUrl: null,
          email: null,
          emailVerifiedAt: null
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
      avatarUrl: null,
      email: null,
      emailVerifiedAt: null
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

  it('returns current household space with member list and scoped stats', async () => {
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123',
          members: [
            createHouseholdMember({
              userId: 'user-1',
              role: HouseholdRole.owner,
              user: {
                id: 'user-1',
                nickname: 'Owner',
                avatarUrl: 'https://example.com/avatar.jpg',
                email: null,
                emailVerifiedAt: null
              }
            }),
            createHouseholdMember({
              id: 'member-2',
              userId: 'user-2',
              role: HouseholdRole.member,
              user: {
                id: 'user-2',
                nickname: 'Partner',
                avatarUrl: null,
                email: null,
                emailVerifiedAt: null
              }
            })
          ]
        })
      },
      order: {
        count: jest.fn()
          .mockResolvedValueOnce(3)
          .mockResolvedValueOnce(2)
      },
      dishReview: {
        count: jest.fn()
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(1)
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.owner
      })
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService)

    const result = await service.getCurrentHouseholdSpace('user-1')

    expect(result).toEqual({
      user: {
        id: 'user-1',
        nickname: 'Owner',
        avatarUrl: 'https://example.com/avatar.jpg',
        email: null,
        emailVerifiedAt: null
      },
      household: {
        id: 'household-1',
        name: 'Our Home',
        role: HouseholdRole.owner,
        inviteCode: 'ABC123'
      },
      members: [
        expect.objectContaining({
          userId: 'user-1',
          nickname: 'Owner',
          role: HouseholdRole.owner
        }),
        expect.objectContaining({
          userId: 'user-2',
          nickname: 'Partner',
          role: HouseholdRole.member
        })
      ],
      stats: {
        totalOrders: 3,
        completedOrders: 2,
        totalReviews: 4,
        photoReviews: 1
      }
    })
    expect(prisma.household.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'household-1'
      }
    }))
    expect(prisma.order.count).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1'
      }
    })
    expect(prisma.order.count).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        status: OrderStatus.done
      }
    })
  })

  it('rejects household space when the user has no household', async () => {
    const service = new HouseholdsService({} as PrismaService, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue(null)
    } as unknown as CurrentSessionService)

    await expect(service.getCurrentHouseholdSpace('user-1')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('returns recent current-household activity only from the scoped household', async () => {
    const prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          createActivityOrder({
            id: 'order-1',
            items: [
              createActivityOrderItem({
                dishNameSnapshot: 'Tomato Eggs',
                dishImageSnapshot: 'https://example.com/dish.jpg',
                quantity: 2
              })
            ]
          })
        ]),
        count: jest.fn()
          .mockResolvedValueOnce(5)
          .mockResolvedValueOnce(3)
      },
      dishReview: {
        findMany: jest.fn().mockResolvedValue([
          createActivityReview()
        ]),
        count: jest.fn()
          .mockResolvedValueOnce(7)
          .mockResolvedValueOnce(4)
      }
    } as unknown as PrismaService
    const service = new HouseholdsService(prisma, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.member
      })
    } as unknown as CurrentSessionService)

    const result = await service.getCurrentHouseholdActivity('user-2')

    expect(result.recentOrders).toEqual([
      expect.objectContaining({
        id: 'order-1',
        itemCount: 2,
        previewDishName: 'Tomato Eggs',
        previewImageUrl: 'https://example.com/dish.jpg'
      })
    ])
    expect(result.recentReviews).toEqual([
      expect.objectContaining({
        id: 'review-1',
        dishId: 'dish-1',
        dishName: 'Tomato Eggs',
        photoUrl: 'https://example.com/review.jpg',
        rating: DishReviewRating.like
      })
    ])
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId: 'household-1'
      }
    }))
    expect(prisma.dishReview.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId: 'household-1'
      }
    }))
  })

  it('allows a regular member to leave only their current household membership', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 })
    const service = new HouseholdsService(
      { householdMember: { deleteMany } } as unknown as PrismaService,
      { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ id: 'membership-1', householdId: 'household-1', userId: 'user-2', role: HouseholdRole.member }) } as unknown as CurrentSessionService
    )

    await expect(service.leaveHousehold('user-2')).resolves.toEqual({ left: true })
    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-2', householdId: 'household-1', role: HouseholdRole.member } })
  })

  it('does not allow the household owner to leave directly', async () => {
    const deleteMany = jest.fn()
    const service = new HouseholdsService(
      { householdMember: { deleteMany } } as unknown as PrismaService,
      { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ id: 'membership-1', householdId: 'household-1', userId: 'user-1', role: HouseholdRole.owner }) } as unknown as CurrentSessionService
    )

    await expect(service.leaveHousehold('user-1')).rejects.toThrow('Household owners must transfer ownership or dissolve the household before leaving.')
    expect(deleteMany).not.toHaveBeenCalled()
  })

  it('rejects a leave when the membership changed concurrently', async () => {
    const service = new HouseholdsService(
      { householdMember: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) } } as unknown as PrismaService,
      { getCurrentMembershipForUserId: jest.fn().mockResolvedValue({ id: 'membership-1', householdId: 'household-1', userId: 'user-2', role: HouseholdRole.member }) } as unknown as CurrentSessionService
    )

    await expect(service.leaveHousehold('user-2')).rejects.toThrow('Household membership changed. Reload and retry.')
  })

  it('dissolves a one-member household only for its owner', async () => {
    const tx = {
      householdMember: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'membership-1',
          householdId: 'household-1',
          role: HouseholdRole.owner
        }),
        count: jest.fn().mockResolvedValue(1)
      },
      journalEventSupplementImage: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 })
      },
      household: {
        delete: jest.fn().mockResolvedValue({ id: 'household-1' })
      }
    }
    const prisma = {
      $transaction: jest.fn(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new HouseholdsService(prisma, {} as CurrentSessionService)

    await expect(service.dissolveHousehold('user-1')).resolves.toEqual({ dissolved: true })
    expect(tx.household.delete).toHaveBeenCalledWith({ where: { id: 'household-1' } })
  })

  it('rejects household dissolution when another member exists', async () => {
    const tx = {
      householdMember: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'membership-1',
          householdId: 'household-1',
          role: HouseholdRole.owner
        }),
        count: jest.fn().mockResolvedValue(2)
      },
      journalEventSupplementImage: {
        deleteMany: jest.fn()
      },
      household: {
        delete: jest.fn()
      }
    }
    const prisma = {
      $transaction: jest.fn(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new HouseholdsService(prisma, {} as CurrentSessionService)

    await expect(service.dissolveHousehold('user-1')).rejects.toThrow('只有一个成员时才能解散小家，请先转让户主。')
    expect(tx.household.delete).not.toHaveBeenCalled()
  })

  it('transfers ownership to another current member in one transaction', async () => {
    const tx = {
      householdMember: {
        findFirst: jest.fn()
          .mockResolvedValueOnce({
            id: 'owner-membership',
            householdId: 'household-1',
            role: HouseholdRole.owner
          })
          .mockResolvedValueOnce({ id: 'member-membership' }),
        updateMany: jest.fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 1 })
      },
      household: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123'
        })
      }
    }
    const prisma = {
      $transaction: jest.fn(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx))
    } as unknown as PrismaService
    const service = new HouseholdsService(prisma, {} as CurrentSessionService)

    await expect(service.transferOwnership('user-1', { targetUserId: 'user-2' })).resolves.toEqual({
      id: 'household-1',
      name: 'Our Home',
      role: HouseholdRole.member,
      inviteCode: 'ABC123'
    })
    expect(tx.householdMember.updateMany).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: expect.objectContaining({ role: HouseholdRole.owner }),
      data: { role: HouseholdRole.member }
    }))
    expect(tx.householdMember.updateMany).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: expect.objectContaining({ role: HouseholdRole.member }),
      data: { role: HouseholdRole.owner }
    }))
  })
})

function createExecutionContext (request: AuthenticatedRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request
    })
  } as unknown as ExecutionContext
}

function createHouseholdMember (overrides: Record<string, unknown> = {}) {
  return {
    id: 'member-1',
    householdId: 'household-1',
    userId: 'user-1',
    role: HouseholdRole.owner,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z'),
    user: {
      id: 'user-1',
      nickname: 'Owner',
      avatarUrl: null,
      email: null,
      emailVerifiedAt: null
    },
    ...overrides
  }
}

function createActivityOrder (overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    householdId: 'household-1',
    createdByUserId: 'user-1',
    status: OrderStatus.done,
    mealLabel: 'Today',
    note: null,
    totalPrice: 56,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z'),
    items: [
      createActivityOrderItem()
    ],
    ...overrides
  }
}

function createActivityOrderItem (overrides: Record<string, unknown> = {}) {
  return {
    id: 'item-1',
    orderId: 'order-1',
    dishId: 'dish-1',
    dishNameSnapshot: 'Tomato Eggs',
    dishImageSnapshot: null,
    quantity: 1,
    unitPrice: 28,
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:00:00.000Z'),
    ...overrides
  }
}

function createActivityReview (overrides: Record<string, unknown> = {}) {
  return {
    id: 'review-1',
    householdId: 'household-1',
    orderId: 'order-1',
    orderItemId: 'item-1',
    dishId: 'dish-1',
    photoObjectKey: 'households/household-1/dish-reviews/photo.jpg',
    photoUrl: 'https://example.com/review.jpg',
    rating: DishReviewRating.like,
    note: 'Keep this one.',
    createdAt: new Date('2026-07-01T12:00:00.000Z'),
    updatedAt: new Date('2026-07-01T12:30:00.000Z'),
    orderItem: createActivityOrderItem(),
    ...overrides
  }
}
