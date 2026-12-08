import { ForbiddenException } from '@nestjs/common'
import { HouseholdRole, PlatformRole } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import {
  DISABLE_SHARING_FEATURES_ACTION,
  ENABLE_SHARING_FEATURES_ACTION,
  FeatureFlagsService
} from '../src/feature-flags/feature-flags.service'
import { HouseholdsService } from '../src/households/households.service'
import { MenuService } from '../src/menu/menu.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { RecipesService } from '../src/recipes/recipes.service'

describe('FeatureFlagsService & sharing enforcement', () => {
  it('defaults sharingEnabled to false and persists toggles via audit logs', async () => {
    const logs: Array<{ action: string; toValue: string; createdAt: Date }> = []
    const prisma = {
      platformAdminAuditLog: {
        findFirst: jest.fn(() => Promise.resolve(logs[logs.length - 1] ?? null)),
        create: jest.fn(({ data }: { data: { action: string; toValue: string } }) => {
          const created = {
            action: data.action,
            toValue: data.toValue,
            createdAt: new Date('2026-12-08T08:10:00.000Z')
          }
          logs.push(created)
          return Promise.resolve(created)
        })
      }
    } as unknown as PrismaService

    const service = new FeatureFlagsService(prisma)
    expect(await service.isSharingEnabled()).toBe(false)

    const enabled = await service.setSharingEnabled('admin-1', true)
    expect(enabled.sharingEnabled).toBe(true)
    expect(await service.isSharingEnabled()).toBe(true)
    expect(logs[logs.length - 1]?.action).toBe(ENABLE_SHARING_FEATURES_ACTION)

    const disabled = await service.setSharingEnabled('admin-1', false)
    expect(disabled.sharingEnabled).toBe(false)
    expect(await service.isSharingEnabled()).toBe(false)
    expect(logs[logs.length - 1]?.action).toBe(DISABLE_SHARING_FEATURES_ACTION)
  })

  it('auto-creates default personal space for new users when sharing is disabled', async () => {
    const createdHousehold = {
      id: 'hh-auto-1',
      name: '我的菜单空间',
      inviteCode: 'ABC234'
    }
    const tx = {
      householdMember: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'mem-1',
          householdId: createdHousehold.id,
          userId: 'user-new',
          role: HouseholdRole.owner,
          household: createdHousehold
        })
      },
      household: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(createdHousehold)
      }
    }
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-new',
          wechatOpenid: 'openid-new',
          nickname: '审核测试员',
          avatarUrl: null,
          email: null,
          emailVerifiedAt: null,
          platformRole: PlatformRole.none,
          memberships: []
        })
      },
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx))
    } as unknown as PrismaService

    const flags = {
      isSharingEnabled: jest.fn().mockResolvedValue(false)
    } as unknown as FeatureFlagsService

    const sessionService = new CurrentSessionService(prisma, flags)
    const session = await sessionService.getSessionForUserId('user-new')

    expect(session.household?.id).toBe('hh-auto-1')
    expect(session.household?.name).toBe('我的菜单空间')
    expect(session.features?.sharingEnabled).toBe(false)
  })

  it('blocks recipe sharing and invite-code joining when sharing is disabled', async () => {
    const disabledFlags = {
      isSharingEnabled: jest.fn().mockResolvedValue(false)
    } as unknown as FeatureFlagsService

    const menuService = new MenuService(
      {} as PrismaService,
      {} as CurrentSessionService,
      {} as RecipesService,
      new JwtTokenService(),
      disabledFlags
    )
    await expect(
      menuService.createDishRecipeShare('user-1', 'dish-1')
    ).rejects.toBeInstanceOf(ForbiddenException)

    const householdsService = new HouseholdsService(
      {} as PrismaService,
      {} as CurrentSessionService,
      undefined,
      disabledFlags
    )
    await expect(
      householdsService.joinHousehold('user-1', { inviteCode: 'ABC234' })
    ).rejects.toBeInstanceOf(ForbiddenException)
  })
})
