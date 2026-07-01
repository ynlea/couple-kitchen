import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { DishReviewRating, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import { DishReviewResponseDto } from './dto/dish-review-response.dto'
import { UpsertDishReviewDto } from './dto/upsert-dish-review.dto'

type DishReviewWithOrderItem = Prisma.DishReviewGetPayload<{
  include: {
    orderItem: true
  }
}>

@Injectable()
export class DishReviewsService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly uploadsService: UploadsService
  ) {}

  async upsertReviewForOrderItem (
    userId: string,
    orderItemId: string,
    dto: UpsertDishReviewDto
  ): Promise<DishReviewResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const orderItem = await this.prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        order: {
          householdId: membership.householdId
        }
      },
      include: {
        order: true,
        review: true
      }
    })

    if (!orderItem) {
      throw new NotFoundException('Order item not found.')
    }

    const nextContent = await this.resolveNextContent(
      membership.householdId,
      orderItem.review,
      dto
    )

    if (!nextContent.photoObjectKey && !nextContent.rating && !nextContent.note) {
      throw new BadRequestException('Review must include a photo, rating, or note.')
    }

    const review = await this.prisma.dishReview.upsert({
      where: {
        orderItemId: orderItem.id
      },
      create: {
        householdId: membership.householdId,
        orderId: orderItem.orderId,
        orderItemId: orderItem.id,
        dishId: orderItem.dishId,
        photoObjectKey: nextContent.photoObjectKey,
        photoUrl: nextContent.photoUrl,
        rating: nextContent.rating,
        note: nextContent.note
      },
      update: {
        photoObjectKey: nextContent.photoObjectKey,
        photoUrl: nextContent.photoUrl,
        rating: nextContent.rating,
        note: nextContent.note
      },
      include: {
        orderItem: true
      }
    })

    return this.toDishReviewResponse(review)
  }

  async listReviewsForDish (
    userId: string,
    dishId: string
  ): Promise<DishReviewResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const reviews = await this.prisma.dishReview.findMany({
      where: {
        householdId: membership.householdId,
        dishId
      },
      orderBy: {
        updatedAt: 'desc'
      },
      include: {
        orderItem: true
      }
    })

    return reviews.map(review => this.toDishReviewResponse(review))
  }

  toDishReviewResponse (review: DishReviewWithOrderItem): DishReviewResponseDto {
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

  private async resolveNextContent (
    householdId: string,
    existingReview: {
      photoObjectKey: string | null
      rating: DishReviewRating | null
      note: string | null
    } | null,
    dto: UpsertDishReviewDto
  ) {
    const photoObjectKey = dto.photoObjectKey === undefined
      ? existingReview?.photoObjectKey ?? null
      : this.normalizeNullableText(dto.photoObjectKey)
    const rating = dto.rating === undefined
      ? existingReview?.rating ?? null
      : dto.rating ?? null
    const note = dto.note === undefined
      ? existingReview?.note ?? null
      : this.normalizeNullableText(dto.note)

    if (photoObjectKey) {
      const uploadedObject = await this.uploadsService.findScopedObject(householdId, photoObjectKey)

      if (!uploadedObject) {
        throw new BadRequestException('Review photo is unavailable.')
      }
    }

    return {
      photoObjectKey,
      photoUrl: photoObjectKey ? this.uploadsService.getPublicUrl(photoObjectKey) : null,
      rating,
      note
    }
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private normalizeNullableText (value: string | null | undefined) {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }
}
