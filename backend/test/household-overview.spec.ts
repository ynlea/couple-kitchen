import { BadRequestException, NotFoundException } from '@nestjs/common'
import { OrderStatus, PlatformRole } from '@prisma/client'
import { HouseholdOverviewService } from '../src/admin/household-overview.service'
import { AuthenticatedAdmin } from '../src/auth/types/authenticated-admin'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ToolboxMedicinesService } from '../src/toolbox/toolbox-medicines.service'

describe('HouseholdOverviewService', () => {
  const admin: AuthenticatedAdmin = {
    id: 'admin-1',
    householdId: 'hh-1',
    platformRole: PlatformRole.none,
    nickname: 'Owner',
    avatarUrl: null,
    email: 'owner@example.com',
  }

  function buildPrisma(overrides: Record<string, unknown> = {}) {
    const dishCount = jest
      .fn()
      .mockResolvedValueOnce(8) // active
      .mockResolvedValueOnce(6) // visible
      .mockResolvedValueOnce(2) // missing image
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'hh-1',
          name: '我们的家',
          timezone: 'Asia/Shanghai',
        }),
      },
      dishCategory: {
        count: jest.fn().mockResolvedValue(3),
      },
      dish: {
        count: dishCount,
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'dish-1',
            name: '番茄炒蛋',
            category: { name: '家常' },
          },
        ]),
      },
      order: {
        count: jest
          .fn()
          .mockResolvedValueOnce(2) // open
          .mockResolvedValueOnce(4), // completed
        findMany: jest
          .fn()
          // open orders for attention
          .mockResolvedValueOnce([
            {
              id: 'order-1',
              mealLabel: '今晚',
              status: OrderStatus.pending,
              createdAt: new Date('2026-07-14T10:00:00.000Z'),
            },
          ])
          // recent created orders
          .mockResolvedValueOnce([
            {
              id: 'order-1',
              mealLabel: '今晚',
              status: OrderStatus.pending,
              createdAt: new Date('2026-07-14T10:00:00.000Z'),
            },
          ])
          // recent completed orders (by updatedAt)
          .mockResolvedValueOnce([
            {
              id: 'order-2',
              mealLabel: '昨晚',
              updatedAt: new Date('2026-07-14T12:00:00.000Z'),
            },
          ]),
      },
      journalEvent: {
        count: jest
          .fn()
          .mockResolvedValueOnce(5) // window
          .mockResolvedValueOnce(2), // week
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'je-1',
            titleSnapshot: '周末散步',
            summarySnapshot: '公园',
            occurredAt: new Date('2026-07-13T08:00:00.000Z'),
            kind: 'custom',
          },
        ]),
      },
      coupleNote: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'note-1',
              title: '买牛奶',
              category: '购物',
              remindDate: new Date('2020-01-01T00:00:00.000Z'),
              remindTime: '09:00',
              createdAt: new Date('2026-07-12T01:00:00.000Z'),
            },
            {
              id: 'note-2',
              title: '未来提醒',
              category: '生活',
              remindDate: new Date('2099-01-01T00:00:00.000Z'),
              remindTime: '09:00',
              createdAt: new Date('2026-07-12T02:00:00.000Z'),
            },
          ])
          .mockResolvedValueOnce([
            {
              id: 'note-1',
              title: '买牛奶',
              category: '购物',
              createdAt: new Date('2026-07-12T01:00:00.000Z'),
            },
          ]),
      },
      dishReview: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'review-1',
            rating: 'like',
            note: '好吃',
            updatedAt: new Date('2026-07-13T12:00:00.000Z'),
            dish: { name: '番茄炒蛋' },
          },
        ]),
      },
      ...overrides,
    }
    return prisma as unknown as PrismaService
  }

  function buildService(prisma: PrismaService) {
    const medicinesService = {
      getCalculator: jest.fn().mockResolvedValue({
        summary: {
          total: 2,
          lowStock: 1,
          purchaseNeeded: 1,
          totalBoxes: 2,
        },
        list: [
          {
            id: 'med-1',
            name: '维生素',
            calculation: {
              isLowStock: true,
              boxesToBuy: 2,
              estimatedDaysRemaining: 3,
            },
          },
        ],
      }),
    } as unknown as ToolboxMedicinesService

    const healthCycleService = {
      getDailyBriefingForHousehold: jest.fn().mockResolvedValue({
        headline: '今天状态平稳',
        primaryReminder: { title: '记录今日状态' },
      }),
    } as unknown as HealthCycleService

    return {
      service: new HouseholdOverviewService(
        prisma,
        medicinesService,
        healthCycleService,
      ),
      medicinesService,
      healthCycleService,
    }
  }

  it('aggregates current household overview only', async () => {
    const prisma = buildPrisma()
    const { service, medicinesService, healthCycleService } =
      buildService(prisma)

    const result = await service.getOverview(admin, 7)

    expect(prisma.household.findUnique).toHaveBeenCalledWith({
      where: { id: 'hh-1' },
      select: { id: true, name: true, timezone: true },
    })
    expect(medicinesService.getCalculator).toHaveBeenCalledWith('admin-1')
    expect(
      healthCycleService.getDailyBriefingForHousehold,
    ).toHaveBeenCalledWith('hh-1')

    expect(result.household).toEqual({ id: 'hh-1', name: '我们的家' })
    expect(result.windowDays).toBe(7)
    expect(result.menu).toEqual({
      activeDishCount: 8,
      visibleDishCount: 6,
      missingImageCount: 2,
      activeCategoryCount: 3,
    })
    expect(result.orders).toEqual({
      openCount: 2,
      completedInWindow: 4,
    })
    expect(result.life.journalEventCountInWindow).toBe(5)
    expect(result.life.weeklyJournal.status).toBe('current')
    expect(result.todos.activeNoteCount).toBe(2)
    expect(result.todos.reminderDueCount).toBe(1)
    expect(result.health.medicines).toEqual({
      lowStockCount: 1,
      purchaseNeededCount: 1,
    })
    expect(result.health.cycle).toEqual({
      summary: '今天状态平稳',
      primaryReminder: '记录今日状态',
    })
    expect(result.attention.some((item) => item.domain === 'menu')).toBe(true)
    expect(result.attention.some((item) => item.domain === 'order')).toBe(true)
    expect(result.attention.some((item) => item.domain === 'note')).toBe(true)
    expect(result.attention.some((item) => item.domain === 'medicine')).toBe(
      true,
    )
    expect(
      result.attention.find((item) => item.domain === 'menu')?.href,
    ).toBe('/dishes')
    expect(
      result.attention.find((item) => item.domain === 'order')?.href,
    ).toBeNull()
    expect(result.recentActivity.length).toBeGreaterThan(0)
    expect(
      result.recentActivity.some((item) => item.id === 'order-done:order-2'),
    ).toBe(true)
    expect(
      result.recentActivity.every((item) => item.href == null || item.href === '/dishes'),
    ).toBe(true)
  })

  it('throws when household is missing', async () => {
    const prisma = buildPrisma({
      household: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    })
    const { service } = buildService(prisma)

    await expect(service.getOverview(admin, 7)).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('returns empty-safe metrics when domains have no data', async () => {
    const emptyCount = jest.fn().mockResolvedValue(0)
    const prisma = buildPrisma({
      dishCategory: { count: emptyCount },
      dish: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      order: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      journalEvent: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      coupleNote: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      dishReview: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    })

    const medicinesService = {
      getCalculator: jest.fn().mockResolvedValue({
        summary: {
          total: 0,
          lowStock: 0,
          purchaseNeeded: 0,
          totalBoxes: 0,
        },
        list: [],
      }),
    } as unknown as ToolboxMedicinesService
    const healthCycleService = {
      getDailyBriefingForHousehold: jest.fn().mockResolvedValue({
        headline: '暂无周期摘要',
        primaryReminder: null,
      }),
    } as unknown as HealthCycleService

    const service = new HouseholdOverviewService(
      prisma,
      medicinesService,
      healthCycleService,
    )
    const result = await service.getOverview(admin)

    expect(result.windowDays).toBe(7)
    expect(result.menu.activeDishCount).toBe(0)
    expect(result.orders.openCount).toBe(0)
    expect(result.todos.activeNoteCount).toBe(0)
    expect(result.attention).toEqual([])
    expect(result.recentActivity).toEqual([])
  })

  it('normalizes windowDays to allowed whitelist values', () => {
    const prisma = buildPrisma()
    const { service } = buildService(prisma)

    expect(service.normalizeWindowDays(7)).toBe(7)
    expect(service.normalizeWindowDays(30)).toBe(30)
    expect(service.normalizeWindowDays(undefined)).toBe(7)
    expect(service.normalizeWindowDays(15)).toBe(7)
  })

  it('scopes dish and order queries by admin householdId', async () => {
    const prisma = buildPrisma()
    const { service } = buildService(prisma)
    await service.getOverview(admin, 30)

    expect(prisma.dish.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: { householdId: 'hh-1' },
        }),
      }),
    )
    expect(prisma.order.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          householdId: 'hh-1',
          status: { in: [OrderStatus.pending, OrderStatus.cooking] },
        }),
      }),
    )
    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          householdId: 'hh-1',
          status: OrderStatus.done,
          updatedAt: expect.objectContaining({ gte: expect.any(Date) }),
        }),
      }),
    )
    expect(prisma.journalEvent.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ householdId: 'hh-1' }),
      }),
    )
  })

  it('tolerates medicine/cycle service failures without 500', async () => {
    const prisma = buildPrisma()
    const medicinesService = {
      getCalculator: jest
        .fn()
        .mockRejectedValue(new BadRequestException('calc failed')),
    } as unknown as ToolboxMedicinesService
    const healthCycleService = {
      getDailyBriefingForHousehold: jest
        .fn()
        .mockRejectedValue(new Error('cycle failed')),
    } as unknown as HealthCycleService

    const service = new HouseholdOverviewService(
      prisma,
      medicinesService,
      healthCycleService,
    )
    const result = await service.getOverview(admin, 7)

    expect(result.health.medicines).toEqual({
      lowStockCount: 0,
      purchaseNeededCount: 0,
    })
    expect(result.health.cycle).toEqual({
      summary: null,
      primaryReminder: null,
    })
  })
})
