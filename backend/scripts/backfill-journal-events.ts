import 'dotenv/config'
import { JournalEventSourceType, OrderStatus, PrismaClient } from '@prisma/client'
import { JournalEventProjectionService } from '../src/journal-events/journal-event-projection.service'

const prisma = new PrismaClient()
const projector = new JournalEventProjectionService()
const execute = process.argv.includes('--execute')

async function main () {
  const [orders, reviews, existing] = await Promise.all([
    prisma.order.findMany({
      where: { status: OrderStatus.done },
      include: { items: true },
      orderBy: { createdAt: 'asc' }
    }),
    prisma.dishReview.findMany({
      include: { orderItem: true },
      orderBy: { createdAt: 'asc' }
    }),
    prisma.journalEvent.findMany({
      where: {
        sourceType: { in: [JournalEventSourceType.order, JournalEventSourceType.review] }
      },
      select: { householdId: true, sourceType: true, sourceId: true }
    })
  ])
  const existingKeys = new Set(existing.map(item => {
    return `${item.householdId}:${item.sourceType}:${item.sourceId}`
  }))
  const missingOrders = orders.filter(order => {
    return !existingKeys.has(`${order.householdId}:${JournalEventSourceType.order}:${order.id}`)
  })
  const missingReviews = reviews.filter(review => {
    return !existingKeys.has(`${review.householdId}:${JournalEventSourceType.review}:${review.id}`)
  })

  console.log(JSON.stringify({
    mode: execute ? 'execute' : 'dry-run',
    source: { orders: orders.length, reviews: reviews.length },
    existing: existing.length,
    missing: { orders: missingOrders.length, reviews: missingReviews.length }
  }, null, 2))

  if (!execute) return

  for (const order of orders) {
    await prisma.$transaction(tx => projector.projectCompletedOrder(tx, order))
  }
  for (const review of reviews) {
    await prisma.$transaction(tx => projector.projectReview(tx, review))
  }

  const finalCount = await prisma.journalEvent.count({
    where: {
      sourceType: { in: [JournalEventSourceType.order, JournalEventSourceType.review] }
    }
  })
  console.log(JSON.stringify({ completed: true, finalCount }, null, 2))
}

main()
  .catch(error => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
