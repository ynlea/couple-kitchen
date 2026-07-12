import { Injectable } from '@nestjs/common'
import { DishReviewRating, JournalEventKind, JournalEventSourceType, Prisma } from '@prisma/client'

interface CompletedOrderProjection {
  id: string
  householdId: string
  mealLabel: string
  note: string | null
  totalPrice: Prisma.Decimal
  createdAt: Date
  items: Array<{
    dishId: string
    dishNameSnapshot: string
    dishImageSnapshot: string | null
    quantity: number
  }>
}

interface ReviewProjection {
  id: string
  householdId: string
  orderId: string
  orderItemId: string
  dishId: string
  photoUrl: string | null
  rating: DishReviewRating | null
  note: string | null
  createdAt: Date
  updatedAt: Date
  orderItem: {
    dishNameSnapshot: string
    dishImageSnapshot: string | null
    quantity: number
  }
}

interface WishProjection {
  id: string
  householdId: string
  title: string
  description: string | null
  category: string
  budgetLevel: string | null
  timeFrame: string | null
  completedAt: Date | null
}

interface AnniversaryProjection {
  id: string
  householdId: string
  title: string
  description: string | null
  category: string
}

@Injectable()
export class JournalEventProjectionService {
  projectCompletedOrder (tx: Prisma.TransactionClient, order: CompletedOrderProjection) {
    const dishNames = order.items.map(item => item.dishNameSnapshot)
    return tx.journalEvent.upsert({
      where: {
        householdId_sourceType_sourceId: {
          householdId: order.householdId,
          sourceType: JournalEventSourceType.order,
          sourceId: order.id
        }
      },
      create: {
        householdId: order.householdId,
        kind: JournalEventKind.order_completed,
        sourceType: JournalEventSourceType.order,
        sourceId: order.id,
        occurredAt: order.createdAt,
        titleSnapshot: `完成了${order.mealLabel}`,
        summarySnapshot: dishNames.join('、'),
        payloadSnapshot: this.orderPayload(order),
        hiddenAt: null
      },
      update: {
        titleSnapshot: `完成了${order.mealLabel}`,
        summarySnapshot: dishNames.join('、'),
        payloadSnapshot: this.orderPayload(order),
        hiddenAt: null
      }
    })
  }

  projectReview (tx: Prisma.TransactionClient, review: ReviewProjection) {
    return tx.journalEvent.upsert({
      where: {
        householdId_sourceType_sourceId: {
          householdId: review.householdId,
          sourceType: JournalEventSourceType.review,
          sourceId: review.id
        }
      },
      create: {
        householdId: review.householdId,
        kind: JournalEventKind.review_saved,
        sourceType: JournalEventSourceType.review,
        sourceId: review.id,
        occurredAt: review.createdAt,
        titleSnapshot: `记录了${review.orderItem.dishNameSnapshot}的味道`,
        summarySnapshot: review.note,
        payloadSnapshot: this.reviewPayload(review),
        hiddenAt: null
      },
      update: {
        titleSnapshot: `记录了${review.orderItem.dishNameSnapshot}的味道`,
        summarySnapshot: review.note,
        payloadSnapshot: this.reviewPayload(review),
        hiddenAt: null
      }
    })
  }

  projectCompletedWish (tx: Prisma.TransactionClient, wish: WishProjection) {
    if (!wish.completedAt) throw new Error('Completed wish requires completedAt.')
    return tx.journalEvent.upsert({
      where: {
        householdId_sourceType_sourceId: {
          householdId: wish.householdId,
          sourceType: JournalEventSourceType.wish,
          sourceId: wish.id
        }
      },
      create: {
        householdId: wish.householdId,
        kind: JournalEventKind.wish_completed,
        sourceType: JournalEventSourceType.wish,
        sourceId: wish.id,
        occurredAt: wish.completedAt,
        titleSnapshot: `完成了愿望：${wish.title}`,
        summarySnapshot: wish.description,
        payloadSnapshot: this.wishPayload(wish),
        hiddenAt: null
      },
      update: {
        occurredAt: wish.completedAt,
        titleSnapshot: `完成了愿望：${wish.title}`,
        summarySnapshot: wish.description,
        payloadSnapshot: this.wishPayload(wish),
        hiddenAt: null
      }
    })
  }

  hideSource (
    tx: Prisma.TransactionClient,
    householdId: string,
    sourceType: JournalEventSourceType,
    sourceId: string
  ) {
    return tx.journalEvent.updateMany({
      where: { householdId, sourceType, sourceId },
      data: { hiddenAt: new Date() }
    })
  }

  projectAnniversaryOccurrence (
    tx: Prisma.TransactionClient,
    anniversary: AnniversaryProjection,
    occurrenceDate: string,
    occurredAt: Date
  ) {
    const sourceId = `${anniversary.id}:${occurrenceDate}`
    return tx.journalEvent.upsert({
      where: { householdId_sourceType_sourceId: { householdId: anniversary.householdId, sourceType: JournalEventSourceType.anniversary_occurrence, sourceId } },
      create: {
        householdId: anniversary.householdId,
        kind: JournalEventKind.anniversary,
        sourceType: JournalEventSourceType.anniversary_occurrence,
        sourceId,
        occurredAt,
        titleSnapshot: anniversary.title,
        summarySnapshot: anniversary.description,
        payloadSnapshot: { anniversaryId: anniversary.id, occurrenceDate, category: anniversary.category },
        hiddenAt: null
      },
      update: {
        titleSnapshot: anniversary.title,
        summarySnapshot: anniversary.description,
        payloadSnapshot: { anniversaryId: anniversary.id, occurrenceDate, category: anniversary.category },
        hiddenAt: null
      }
    })
  }

  private orderPayload (order: CompletedOrderProjection): Prisma.InputJsonObject {
    return {
      orderId: order.id,
      mealLabel: order.mealLabel,
      note: order.note,
      totalPrice: Number(order.totalPrice),
      items: order.items.map(item => ({
        dishId: item.dishId,
        name: item.dishNameSnapshot,
        imageUrl: item.dishImageSnapshot,
        quantity: item.quantity
      }))
    }
  }

  private reviewPayload (review: ReviewProjection): Prisma.InputJsonObject {
    return {
      reviewId: review.id,
      orderId: review.orderId,
      orderItemId: review.orderItemId,
      dishId: review.dishId,
      dishName: review.orderItem.dishNameSnapshot,
      dishImageUrl: review.orderItem.dishImageSnapshot,
      quantity: review.orderItem.quantity,
      photoUrl: review.photoUrl,
      rating: review.rating,
      note: review.note
    }
  }

  private wishPayload (wish: WishProjection): Prisma.InputJsonObject {
    return {
      wishId: wish.id,
      title: wish.title,
      description: wish.description,
      category: wish.category,
      budgetLevel: wish.budgetLevel,
      timeFrame: wish.timeFrame
    }
  }
}
