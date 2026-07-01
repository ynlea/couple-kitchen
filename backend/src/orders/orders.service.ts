import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { OrderStatus, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { DishReviewResponseDto } from '../dish-reviews/dto/dish-review-response.dto'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto'
import { OrderQueryDto } from './dto/order-query.dto'
import { OrderResponseDto } from './dto/order-response.dto'

const ESTIMATED_UNIT_PRICE = 28
const DEFAULT_MEAL_LABEL = '今日点餐'
const SYSTEM_SNAPSHOT_CATEGORY_ID = 'system-menu-snapshots'
const SYSTEM_SNAPSHOT_CATEGORY_NAME = 'Menu snapshots'
const TERMINAL_STATUSES = new Set<OrderStatus>([
  OrderStatus.done,
  OrderStatus.cancelled
])

type OrderWithItems = Prisma.OrderGetPayload<{
  include: {
    items: {
      include: {
        review: true
      }
    }
  }
}>

interface ResolvedOrderItem {
  dishId: string
  dishNameSnapshot: string
  dishImageSnapshot: string | null
  quantity: number
  unitPrice: number
}

@Injectable()
export class OrdersService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  async createOrder (userId: string, dto: CreateOrderDto): Promise<OrderResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)

    const order = await this.prisma.$transaction(async tx => {
      const items = await Promise.all(dto.items.map(item => this.resolveOrderItem(tx, item)))
      const totalPrice = items.reduce((sum, item) => {
        return sum + item.unitPrice * item.quantity
      }, 0)

      return tx.order.create({
        data: {
          householdId: membership.householdId,
          createdByUserId: userId,
          mealLabel: this.normalizeText(dto.mealLabel) ?? DEFAULT_MEAL_LABEL,
          note: this.normalizeText(dto.note),
          totalPrice,
          items: {
            create: items
          }
        },
        include: this.orderInclude()
      })
    })

    return this.toOrderResponse(order)
  }

  async listOrders (userId: string, query: OrderQueryDto): Promise<OrderResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const where: Prisma.OrderWhereInput = {
      householdId: membership.householdId
    }

    if (query.status) {
      where.status = query.status
    } else if (query.scope === 'active') {
      where.status = {
        notIn: [OrderStatus.done, OrderStatus.cancelled]
      }
    } else if (query.scope === 'history') {
      where.status = {
        in: [OrderStatus.done, OrderStatus.cancelled]
      }
    }

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: {
        createdAt: 'desc'
      },
      include: this.orderInclude()
    })

    return orders.map(order => this.toOrderResponse(order))
  }

  async getOrder (userId: string, orderId: string): Promise<OrderResponseDto> {
    const order = await this.getScopedOrderOrThrow(userId, orderId)
    return this.toOrderResponse(order)
  }

  async cancelOrder (userId: string, orderId: string): Promise<OrderResponseDto> {
    const order = await this.getScopedOrderOrThrow(userId, orderId)

    if (TERMINAL_STATUSES.has(order.status)) {
      throw new ConflictException('Order is already finished.')
    }

    return this.updateOrderStatus(order.id, OrderStatus.cancelled)
  }

  async advanceOrder (userId: string, orderId: string): Promise<OrderResponseDto> {
    const order = await this.getScopedOrderOrThrow(userId, orderId)

    if (order.status === OrderStatus.pending) {
      return this.updateOrderStatus(order.id, OrderStatus.cooking)
    }

    if (order.status === OrderStatus.cooking) {
      return this.updateOrderStatus(order.id, OrderStatus.done)
    }

    throw new ConflictException('Order cannot be advanced from its current status.')
  }

  async setOrderStatus (
    userId: string,
    orderId: string,
    status: OrderStatus
  ): Promise<OrderResponseDto> {
    const order = await this.getScopedOrderOrThrow(userId, orderId)

    if (TERMINAL_STATUSES.has(order.status) && order.status !== status) {
      throw new ConflictException('Order is already finished.')
    }

    if (order.status === status) {
      return this.toOrderResponse(order)
    }

    return this.updateOrderStatus(order.id, status)
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private async getScopedOrderOrThrow (userId: string, orderId: string): Promise<OrderWithItems> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        householdId: membership.householdId
      },
      include: this.orderInclude()
    })

    if (!order) {
      throw new NotFoundException('Order not found.')
    }

    return order
  }

  private async updateOrderStatus (
    orderId: string,
    status: OrderStatus
  ): Promise<OrderResponseDto> {
    const order = await this.prisma.order.update({
      where: {
        id: orderId
      },
      data: {
        status
      },
      include: this.orderInclude()
    })

    return this.toOrderResponse(order)
  }

  private async resolveOrderItem (
    tx: Prisma.TransactionClient,
    dto: CreateOrderItemDto
  ): Promise<ResolvedOrderItem> {
    const existingDish = await tx.dish.findUnique({
      where: {
        id: dto.dishId
      },
      select: {
        id: true,
        name: true,
        imageUrl: true
      }
    })

    if (existingDish) {
      return {
        dishId: existingDish.id,
        dishNameSnapshot: existingDish.name,
        dishImageSnapshot: existingDish.imageUrl,
        quantity: dto.quantity,
        unitPrice: ESTIMATED_UNIT_PRICE
      }
    }

    const name = this.normalizeText(dto.name)

    if (!name) {
      throw new BadRequestException('Dish snapshot name is required.')
    }

    const category = await tx.dishCategory.upsert({
      where: {
        id: SYSTEM_SNAPSHOT_CATEGORY_ID
      },
      update: {},
      create: {
        id: SYSTEM_SNAPSHOT_CATEGORY_ID,
        householdId: null,
        name: SYSTEM_SNAPSHOT_CATEGORY_NAME,
        sortOrder: 9999
      },
      select: {
        id: true
      }
    })

    const dish = await tx.dish.create({
      data: {
        id: dto.dishId,
        categoryId: category.id,
        name,
        description: 'Imported from an order snapshot.',
        imageUrl: this.normalizeText(dto.imageUrl),
        tags: [],
        sortOrder: 0,
        isActive: true
      },
      select: {
        id: true,
        name: true,
        imageUrl: true
      }
    })

    return {
      dishId: dish.id,
      dishNameSnapshot: dish.name,
      dishImageSnapshot: dish.imageUrl,
      quantity: dto.quantity,
      unitPrice: ESTIMATED_UNIT_PRICE
    }
  }

  private orderInclude () {
    return {
      items: {
        include: {
          review: true
        },
        orderBy: {
          createdAt: 'asc' as const
        }
      }
    }
  }

  private toOrderResponse (order: OrderWithItems): OrderResponseDto {
    return {
      id: order.id,
      createdAt: order.createdAt.toISOString(),
      submittedAt: this.formatSubmittedAt(order.createdAt),
      mealLabel: order.mealLabel,
      status: order.status,
      note: order.note,
      totalPrice: Number(order.totalPrice),
      items: order.items.map(item => ({
        id: item.id,
        dishId: item.dishId,
        name: item.dishNameSnapshot,
        imageUrl: item.dishImageSnapshot,
        quantity: item.quantity,
        unitPrice: item.unitPrice ? Number(item.unitPrice) : ESTIMATED_UNIT_PRICE,
        review: item.review
          ? this.toDishReviewResponse({
              ...item.review,
              orderItem: item
            })
          : null
      }))
    }
  }

  private toDishReviewResponse (
    review: NonNullable<OrderWithItems['items'][number]['review']> & {
      orderItem: OrderWithItems['items'][number]
    }
  ): DishReviewResponseDto {
    return {
      id: review.id,
      orderId: review.orderId,
      orderItemId: review.orderItemId,
      dishId: review.dishId,
      dishName: review.orderItem.dishNameSnapshot,
      dishImageUrl: review.orderItem.dishImageSnapshot,
      quantity: review.orderItem.quantity,
      photoObjectKey: review.photoObjectKey,
      photoUrl: review.photoUrl,
      rating: review.rating,
      note: review.note,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString()
    }
  }

  private formatSubmittedAt (date: Date): string {
    const hour = String(date.getHours()).padStart(2, '0')
    const minute = String(date.getMinutes()).padStart(2, '0')
    return `${hour}:${minute}`
  }

  private normalizeText (value: string | undefined): string | null {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }
}
