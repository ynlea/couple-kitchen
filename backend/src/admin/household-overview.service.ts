import { Injectable, NotFoundException } from '@nestjs/common'
import { OrderStatus } from '@prisma/client'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import {
  getWeekStartKey,
  zonedDateTimeToUtc,
} from '../common/utils/timezone-date'
import { HealthCycleService } from '../health-cycle/health-cycle.service'
import { PrismaService } from '../prisma/prisma.service'
import { ToolboxMedicinesService } from '../toolbox/toolbox-medicines.service'
import {
  HOUSEHOLD_OVERVIEW_WINDOW_DAYS,
  HouseholdOverviewActivityItemDto,
  HouseholdOverviewAttentionItemDto,
  HouseholdOverviewResponseDto,
  HouseholdOverviewWindowDays,
} from './dto/household-overview.dto'

const DEFAULT_WINDOW_DAYS: HouseholdOverviewWindowDays = 7
const DEFAULT_REMIND_TIME = '09:00'
const ATTENTION_PER_DOMAIN = 5
const ATTENTION_TOTAL = 20
const RECENT_ACTIVITY_LIMIT = 15
const TITLE_MAX = 40

type AttentionDomain = HouseholdOverviewAttentionItemDto['domain']

@Injectable()
export class HouseholdOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly medicinesService: ToolboxMedicinesService,
    private readonly healthCycleService: HealthCycleService,
  ) {}

  async getOverview(
    admin: AuthenticatedAdmin,
    windowDaysInput?: number,
  ): Promise<HouseholdOverviewResponseDto> {
    return this.buildOverview(admin.householdId, windowDaysInput, admin.id)
  }

  async getOverviewForHousehold(
    householdId: string,
    windowDaysInput?: number,
  ): Promise<HouseholdOverviewResponseDto> {
    return this.buildOverview(householdId, windowDaysInput)
  }

  private async buildOverview(
    householdId: string,
    windowDaysInput?: number,
    actorUserId?: string,
  ): Promise<HouseholdOverviewResponseDto> {
    const windowDays = this.normalizeWindowDays(windowDaysInput)
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: {
        id: true,
        name: true,
        timezone: true,
      },
    })

    if (!household) {
      throw new NotFoundException('Household not found.')
    }

    const timezone = household.timezone || 'Asia/Shanghai'
    const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000)
    const generatedAt = new Date()
    const weekStart = getWeekStartKey(generatedAt, timezone)

    const [
      activeCategoryCount,
      activeDishCount,
      visibleDishCount,
      missingImageCount,
      missingImageDishes,
      openOrderCount,
      completedInWindow,
      openOrders,
      journalEventCountInWindow,
      journalEvents,
      weekJournalEventCount,
      activeNotes,
      medicineCalculator,
      cycleBriefing,
      recentCreatedOrders,
      recentCompletedOrders,
      recentNotes,
      recentReviews,
    ] = await Promise.all([
      this.prisma.dishCategory.count({
        where: { householdId, archivedAt: null },
      }),
      this.prisma.dish.count({
        where: {
          archivedAt: null,
          category: { householdId },
        },
      }),
      this.prisma.dish.count({
        where: {
          archivedAt: null,
          isActive: true,
          category: { householdId },
        },
      }),
      this.prisma.dish.count({
        where: {
          archivedAt: null,
          category: { householdId },
          OR: [{ imageUrl: null }, { imageUrl: '' }],
        },
      }),
      this.prisma.dish.findMany({
        where: {
          archivedAt: null,
          category: { householdId },
          OR: [{ imageUrl: null }, { imageUrl: '' }],
        },
        select: {
          id: true,
          name: true,
          category: { select: { name: true } },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: ATTENTION_PER_DOMAIN,
      }),
      this.prisma.order.count({
        where: {
          householdId,
          status: { in: [OrderStatus.pending, OrderStatus.cooking] },
        },
      }),
      this.prisma.order.count({
        where: {
          householdId,
          status: OrderStatus.done,
          updatedAt: { gte: since },
        },
      }),
      this.prisma.order.findMany({
        where: {
          householdId,
          status: { in: [OrderStatus.pending, OrderStatus.cooking] },
        },
        select: {
          id: true,
          mealLabel: true,
          status: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: ATTENTION_PER_DOMAIN,
      }),
      this.prisma.journalEvent.count({
        where: {
          householdId,
          hiddenAt: null,
          occurredAt: { gte: since },
        },
      }),
      this.prisma.journalEvent.findMany({
        where: {
          householdId,
          hiddenAt: null,
          occurredAt: { gte: since },
        },
        select: {
          id: true,
          titleSnapshot: true,
          summarySnapshot: true,
          occurredAt: true,
          kind: true,
        },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ACTIVITY_LIMIT,
      }),
      this.prisma.journalEvent.count({
        where: {
          householdId,
          hiddenAt: null,
          occurredAt: {
            gte: zonedDateTimeToUtc(weekStart, '00:00', timezone),
          },
        },
      }),
      this.prisma.coupleNote.findMany({
        where: {
          householdId,
          deletedAt: null,
        },
        select: {
          id: true,
          title: true,
          category: true,
          remindDate: true,
          remindTime: true,
          createdAt: true,
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      }),
      (actorUserId
        ? this.medicinesService.getCalculator(actorUserId)
        : this.medicinesService.getCalculatorForHousehold(householdId)
      ).catch(() => null),
      this.healthCycleService
        .getDailyBriefingForHousehold(householdId)
        .catch(() => null),
      this.prisma.order.findMany({
        where: {
          householdId,
          createdAt: { gte: since },
        },
        select: {
          id: true,
          mealLabel: true,
          status: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ACTIVITY_LIMIT,
      }),
      // 完成时间可能落在窗口内，但创建时间更早；单独按 updatedAt 取完成事件
      this.prisma.order.findMany({
        where: {
          householdId,
          status: OrderStatus.done,
          updatedAt: { gte: since },
        },
        select: {
          id: true,
          mealLabel: true,
          updatedAt: true,
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ACTIVITY_LIMIT,
      }),
      this.prisma.coupleNote.findMany({
        where: {
          householdId,
          deletedAt: null,
          createdAt: { gte: since },
        },
        select: {
          id: true,
          title: true,
          category: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ACTIVITY_LIMIT,
      }),
      this.prisma.dishReview.findMany({
        where: {
          householdId,
          updatedAt: { gte: since },
        },
        select: {
          id: true,
          rating: true,
          note: true,
          updatedAt: true,
          dish: { select: { name: true } },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ACTIVITY_LIMIT,
      }),
    ])

    const dueNotes = activeNotes.filter((note) =>
      this.isReminderDue(note, timezone, generatedAt),
    )

    const attention = this.buildAttention({
      missingImageDishes,
      openOrders,
      dueNotes,
      medicines: medicineCalculator?.list ?? [],
    })

    const recentActivity = this.buildRecentActivity({
      recentCreatedOrders,
      recentCompletedOrders,
      journalEvents,
      recentNotes,
      recentReviews,
    })

    return {
      household: {
        id: household.id,
        name: household.name,
      },
      windowDays,
      generatedAt: generatedAt.toISOString(),
      menu: {
        activeDishCount,
        visibleDishCount,
        missingImageCount,
        activeCategoryCount,
      },
      orders: {
        openCount: openOrderCount,
        completedInWindow,
      },
      life: {
        journalEventCountInWindow,
        weeklyJournal: {
          status: 'current',
          weekStart,
          titleHint:
            weekJournalEventCount > 0
              ? `本周进行中 · ${weekJournalEventCount} 条时光`
              : '本周进行中 · 暂无记录',
        },
      },
      todos: {
        activeNoteCount: activeNotes.length,
        reminderDueCount: dueNotes.length,
      },
      health: {
        medicines: {
          lowStockCount: medicineCalculator?.summary.lowStock ?? 0,
          purchaseNeededCount: medicineCalculator?.summary.purchaseNeeded ?? 0,
        },
        cycle: {
          summary: cycleBriefing?.headline ?? null,
          primaryReminder: cycleBriefing?.primaryReminder?.title ?? null,
        },
      },
      attention,
      recentActivity,
    }
  }

  normalizeWindowDays(input?: number): HouseholdOverviewWindowDays {
    if (
      typeof input === 'number' &&
      (HOUSEHOLD_OVERVIEW_WINDOW_DAYS as readonly number[]).includes(input)
    ) {
      return input as HouseholdOverviewWindowDays
    }
    return DEFAULT_WINDOW_DAYS
  }

  private isReminderDue(
    note: {
      remindDate: Date | null
      remindTime: string | null
    },
    timezone: string,
    now: Date,
  ): boolean {
    if (!note.remindDate) return false
    const remindDate = note.remindDate.toISOString().slice(0, 10)
    const remindTime = note.remindTime ?? DEFAULT_REMIND_TIME
    try {
      const effectiveAt = zonedDateTimeToUtc(remindDate, remindTime, timezone)
      return effectiveAt.getTime() <= now.getTime()
    } catch {
      return false
    }
  }

  private buildAttention(input: {
    missingImageDishes: Array<{
      id: string
      name: string
      category: { name: string } | null
    }>
    openOrders: Array<{
      id: string
      mealLabel: string
      status: OrderStatus
      createdAt: Date
    }>
    dueNotes: Array<{
      id: string
      title: string
      category: string
      remindDate: Date | null
      remindTime: string | null
    }>
    medicines: Array<{
      id: string
      name: string
      calculation: {
        isLowStock: boolean
        boxesToBuy: number
        estimatedDaysRemaining: number
      }
    }>
  }): HouseholdOverviewAttentionItemDto[] {
    const items: HouseholdOverviewAttentionItemDto[] = []

    for (const dish of input.missingImageDishes.slice(0, ATTENTION_PER_DOMAIN)) {
      items.push({
        id: `menu:${dish.id}`,
        domain: 'menu',
        title: this.truncate(dish.name),
        detail: `${dish.category?.name || '未分类'} · 缺少封面图`,
        href: '/dishes',
        severity: 'warn',
      })
    }

    for (const order of input.openOrders.slice(0, ATTENTION_PER_DOMAIN)) {
      items.push({
        id: `order:${order.id}`,
        domain: 'order',
        title: this.truncate(order.mealLabel || '待处理订单'),
        detail:
          order.status === OrderStatus.cooking ? '烹饪中' : '待接单/待处理',
        href: null,
        severity: 'warn',
      })
    }

    for (const note of input.dueNotes.slice(0, ATTENTION_PER_DOMAIN)) {
      const remindDate = note.remindDate
        ? note.remindDate.toISOString().slice(0, 10)
        : ''
      items.push({
        id: `note:${note.id}`,
        domain: 'note',
        title: this.truncate(note.title),
        detail: remindDate
          ? `${note.category} · 提醒 ${remindDate}${note.remindTime ? ` ${note.remindTime}` : ''}`
          : `${note.category} · 提醒已到期`,
        href: null,
        severity: 'warn',
      })
    }

    const medicineAttention = input.medicines
      .filter(
        (medicine) =>
          medicine.calculation.isLowStock || medicine.calculation.boxesToBuy > 0,
      )
      .slice(0, ATTENTION_PER_DOMAIN)

    for (const medicine of medicineAttention) {
      const days = medicine.calculation.estimatedDaysRemaining
      const detailParts = [
        medicine.calculation.isLowStock
          ? `预计还可 ${days} 天`
          : null,
        medicine.calculation.boxesToBuy > 0
          ? `建议采购 ${medicine.calculation.boxesToBuy} 盒`
          : null,
      ].filter(Boolean)
      items.push({
        id: `medicine:${medicine.id}`,
        domain: 'medicine',
        title: this.truncate(medicine.name),
        detail: detailParts.join(' · ') || '库存需关注',
        href: null,
        severity: 'warn',
      })
    }

    return this.limitByDomain(items, ATTENTION_PER_DOMAIN).slice(
      0,
      ATTENTION_TOTAL,
    )
  }

  private buildRecentActivity(input: {
    recentCreatedOrders: Array<{
      id: string
      mealLabel: string
      status: OrderStatus
      createdAt: Date
    }>
    recentCompletedOrders: Array<{
      id: string
      mealLabel: string
      updatedAt: Date
    }>
    journalEvents: Array<{
      id: string
      titleSnapshot: string
      summarySnapshot: string | null
      occurredAt: Date
      kind: string
    }>
    recentNotes: Array<{
      id: string
      title: string
      category: string
      createdAt: Date
    }>
    recentReviews: Array<{
      id: string
      rating: string | null
      note: string | null
      updatedAt: Date
      dish: { name: string }
    }>
  }): HouseholdOverviewActivityItemDto[] {
    const items: HouseholdOverviewActivityItemDto[] = []

    for (const order of input.recentCreatedOrders) {
      items.push({
        id: `order-created:${order.id}`,
        domain: 'order',
        title: `新订单 · ${this.truncate(order.mealLabel || '点餐')}`,
        detail: this.orderStatusLabel(order.status),
        occurredAt: order.createdAt.toISOString(),
        href: null,
      })
    }

    for (const order of input.recentCompletedOrders) {
      items.push({
        id: `order-done:${order.id}`,
        domain: 'order',
        title: `订单完成 · ${this.truncate(order.mealLabel || '点餐')}`,
        detail: null,
        occurredAt: order.updatedAt.toISOString(),
        href: null,
      })
    }

    for (const event of input.journalEvents) {
      items.push({
        id: `journal:${event.id}`,
        domain: 'journal',
        title: this.truncate(event.titleSnapshot || '时光记录'),
        detail: event.summarySnapshot
          ? this.truncate(event.summarySnapshot)
          : null,
        occurredAt: event.occurredAt.toISOString(),
        href: null,
      })
    }

    for (const note of input.recentNotes) {
      items.push({
        id: `note:${note.id}`,
        domain: 'note',
        title: `备忘 · ${this.truncate(note.title)}`,
        detail: note.category,
        occurredAt: note.createdAt.toISOString(),
        href: null,
      })
    }

    for (const review of input.recentReviews) {
      items.push({
        id: `review:${review.id}`,
        domain: 'review',
        title: `评价 · ${this.truncate(review.dish.name)}`,
        detail: review.note
          ? this.truncate(review.note)
          : this.reviewRatingLabel(review.rating),
        occurredAt: review.updatedAt.toISOString(),
        href: null,
      })
    }

    return items
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      )
      .slice(0, RECENT_ACTIVITY_LIMIT)
  }

  private limitByDomain(
    items: HouseholdOverviewAttentionItemDto[],
    perDomain: number,
  ): HouseholdOverviewAttentionItemDto[] {
    const counts = new Map<AttentionDomain, number>()
    const result: HouseholdOverviewAttentionItemDto[] = []
    for (const item of items) {
      const used = counts.get(item.domain) ?? 0
      if (used >= perDomain) continue
      counts.set(item.domain, used + 1)
      result.push(item)
    }
    return result
  }

  private truncate(value: string, max = TITLE_MAX): string {
    const text = value.trim()
    if (text.length <= max) return text
    return `${text.slice(0, max - 1)}…`
  }

  private orderStatusLabel(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.pending:
        return '待处理'
      case OrderStatus.cooking:
        return '烹饪中'
      case OrderStatus.done:
        return '已完成'
      case OrderStatus.cancelled:
        return '已取消'
      default:
        return status
    }
  }

  private reviewRatingLabel(rating: string | null): string | null {
    if (!rating) return null
    switch (rating) {
      case 'like':
        return '喜欢'
      case 'normal':
        return '一般'
      case 'adjust':
        return '需调整'
      default:
        return rating
    }
  }
}
