import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { DishReviewRating, Prisma } from '@prisma/client'
import { Buffer } from 'buffer'
import { CurrentSessionService } from '../auth/current-session.service'
import { JournalEventProjectionService } from '../journal-events/journal-event-projection.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import {
  DishReviewPageQueryDto,
  DishReviewPageResponseDto,
  DishReviewSummaryResponseDto,
} from './dto/dish-review-history.dto'
import { DishReviewResponseDto } from './dto/dish-review-response.dto'
import { UpsertDishReviewDto } from './dto/upsert-dish-review.dto'

type DishReviewWithOrderItem = Prisma.DishReviewGetPayload<{
  include: {
    orderItem: true
  }
}>

interface DishReviewCursor {
  updatedAt: string
  id: string
}

@Injectable()
export class DishReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly uploadsService: UploadsService,
    private readonly journalEventProjectionService: JournalEventProjectionService,
  ) {}

  async upsertReviewForOrderItem(
    userId: string,
    orderItemId: string,
    dto: UpsertDishReviewDto,
  ): Promise<DishReviewResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const orderItem = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        order: {
          householdId: membership.householdId,
        },
      },
      include: {
        order: true,
        review: true,
      },
    })

    if (!orderItem) {
      throw new NotFoundException('Order item not found.')
    }

    const nextContent = await this.resolveNextContent(
      membership.householdId,
      orderItem.review,
      dto,
    )

    if (
      !nextContent.photoObjectKey &&
      !nextContent.rating &&
      !nextContent.note
    ) {
      throw new BadRequestException(
        'Review must include a photo, rating, or note.',
      )
    }

    const review = await this.prisma.$transaction(async tx => {
      const saved = await tx.dishReview.upsert({
        where: {
          orderItemId: orderItem.id,
        },
        create: {
          householdId: membership.householdId,
          orderId: orderItem.orderId,
          orderItemId: orderItem.id,
          dishId: orderItem.dishId,
          photoObjectKey: nextContent.photoObjectKey,
          photoUrl: nextContent.photoUrl,
          rating: nextContent.rating,
          note: nextContent.note,
        },
        update: {
          photoObjectKey: nextContent.photoObjectKey,
          photoUrl: nextContent.photoUrl,
          rating: nextContent.rating,
          note: nextContent.note,
        },
        include: {
          orderItem: true,
        },
      })
      await this.journalEventProjectionService.projectReview(tx, saved)
      return saved
    })

    return this.toDishReviewResponse(review)
  }

  async listReviewsForDish(
    userId: string,
    dishId: string,
  ): Promise<DishReviewResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const reviews = await this.prisma.dishReview.findMany({
      where: {
        householdId: membership.householdId,
        dishId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        orderItem: true,
      },
    })

    return reviews.map((review) => this.toDishReviewResponse(review))
  }

  async getReviewSummary(
    userId: string,
    dishId: string,
    recentLimit: number,
  ): Promise<DishReviewSummaryResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    return this.getReviewSummaryForHousehold(
      membership.householdId,
      dishId,
      recentLimit,
    )
  }

  async getReviewSummaryForHousehold(
    householdId: string,
    dishId: string,
    recentLimit: number,
  ): Promise<DishReviewSummaryResponseDto> {
    await this.assertAccessibleDish(householdId, dishId)
    const where = {
      householdId,
      dishId,
    }
    const [total, ratingGroups, recent] = await Promise.all([
      this.prisma.dishReview.count({ where }),
      this.prisma.dishReview.groupBy({
        by: ['rating'],
        where,
        _count: {
          _all: true,
        },
      }),
      this.prisma.dishReview.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: recentLimit,
        include: {
          orderItem: true,
        },
      }),
    ])
    const counts = {
      total,
      like: 0,
      normal: 0,
      adjust: 0,
    }

    for (const group of ratingGroups) {
      if (group.rating) {
        counts[group.rating] = group._count._all
      }
    }

    return {
      summary: counts,
      recent: recent.map((review) => this.toDishReviewResponse(review)),
    }
  }

  async getReviewPage(
    userId: string,
    dishId: string,
    query: DishReviewPageQueryDto,
  ): Promise<DishReviewPageResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    return this.getReviewPageForHousehold(membership.householdId, dishId, query)
  }

  async getReviewPageForHousehold(
    householdId: string,
    dishId: string,
    query: DishReviewPageQueryDto,
  ): Promise<DishReviewPageResponseDto> {
    await this.assertAccessibleDish(householdId, dishId)
    const limit = query.limit ?? 20
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : null
    const where: Prisma.DishReviewWhereInput = {
      householdId,
      dishId,
      rating: query.rating,
      ...(cursor
        ? {
            OR: [
              { updatedAt: { lt: new Date(cursor.updatedAt) } },
              {
                updatedAt: new Date(cursor.updatedAt),
                id: { lt: cursor.id },
              },
            ],
          }
        : {}),
    }
    const reviews = await this.prisma.dishReview.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: {
        orderItem: true,
      },
    })
    const hasMore = reviews.length > limit
    const pageItems = hasMore ? reviews.slice(0, limit) : reviews
    const lastItem = pageItems.at(-1)

    return {
      items: pageItems.map((review) => this.toDishReviewResponse(review)),
      nextCursor:
        hasMore && lastItem
          ? this.encodeCursor(lastItem.updatedAt, lastItem.id)
          : null,
      hasMore,
    }
  }

  toDishReviewResponse(review: DishReviewWithOrderItem): DishReviewResponseDto {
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
      updatedAt: review.updatedAt.toISOString(),
    }
  }

  private async resolveNextContent(
    householdId: string,
    existingReview: {
      photoObjectKey: string | null
      rating: DishReviewRating | null
      note: string | null
    } | null,
    dto: UpsertDishReviewDto,
  ) {
    const photoObjectKey =
      dto.photoObjectKey === undefined
        ? (existingReview?.photoObjectKey ?? null)
        : this.normalizeNullableText(dto.photoObjectKey)
    const rating =
      dto.rating === undefined
        ? (existingReview?.rating ?? null)
        : (dto.rating ?? null)
    const note =
      dto.note === undefined
        ? (existingReview?.note ?? null)
        : this.normalizeNullableText(dto.note)

    if (photoObjectKey) {
      const uploadedObject = await this.uploadsService.findScopedObject(
        householdId,
        photoObjectKey,
      )

      if (!uploadedObject) {
        throw new BadRequestException('Review photo is unavailable.')
      }
    }

    return {
      photoObjectKey,
      photoUrl: photoObjectKey
        ? this.uploadsService.getPublicUrl(photoObjectKey)
        : null,
      rating,
      note,
    }
  }

  private async getCurrentMembershipOrThrow(userId: string) {
    const membership =
      await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private async assertAccessibleDish(
    householdId: string,
    dishId: string,
  ): Promise<void> {
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        isActive: true,
        archivedAt: null,
        category: {
          householdId,
          archivedAt: null,
        },
      },
      select: {
        id: true,
      },
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }
  }

  private encodeCursor(updatedAt: Date, id: string): string {
    return Buffer.from(
      JSON.stringify({
        updatedAt: updatedAt.toISOString(),
        id,
      } satisfies DishReviewCursor),
    ).toString('base64url')
  }

  private decodeCursor(cursor: string): DishReviewCursor {
    try {
      const decoded = JSON.parse(
        Buffer.from(cursor, 'base64url').toString('utf8'),
      ) as Partial<DishReviewCursor>
      const updatedAt =
        typeof decoded.updatedAt === 'string'
          ? new Date(decoded.updatedAt)
          : null

      if (
        !updatedAt ||
        Number.isNaN(updatedAt.getTime()) ||
        typeof decoded.id !== 'string' ||
        !decoded.id.trim()
      ) {
        throw new Error('Invalid cursor payload.')
      }

      return {
        updatedAt: updatedAt.toISOString(),
        id: decoded.id,
      }
    } catch {
      throw new BadRequestException('Invalid review cursor.')
    }
  }

  private normalizeNullableText(value: string | null | undefined) {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }
}
