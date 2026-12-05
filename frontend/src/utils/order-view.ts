import { ORDER_STATUS_LABELS } from '../constants/orders'
import type { RuntimeOrder } from '../types/order'

const LEGACY_DEFAULT_MEAL_LABEL = '今日点餐'

export function getOrderTotalQuantity (order: RuntimeOrder) {
  return order.items.reduce((total, item) => total + item.quantity, 0)
}

export function getPendingReviewItemCount (order: RuntimeOrder) {
  return order.items.reduce((total, item) => total + (item.review == null ? 1 : 0), 0)
}

export function isOrderActive (order: RuntimeOrder) {
  return order.status === 'pending' || order.status === 'cooking'
}

export function isOrderPendingReview (order: RuntimeOrder) {
  return order.status === 'done' && getPendingReviewItemCount(order) > 0
}

export function getOrderSummaryNames (order: RuntimeOrder) {
  const names = order.items
    .map(item => item.name.trim())
    .filter(Boolean)

  if (names.length <= 2) return names.join('、')
  return `${names.slice(0, 2).join('、')}等 ${names.length} 道菜`
}

export function getOrderMealLabel (order: RuntimeOrder) {
  const label = order.mealLabel.trim()
  if (label && label !== LEGACY_DEFAULT_MEAL_LABEL) return label
  return getMealLabelForDate(order.createdAt)
}

export function getMealLabelForDate (value: Date | string) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '点餐记录'

  const hour = date.getHours()
  if (hour >= 5 && hour < 10) return '早餐'
  if (hour >= 10 && hour < 15) return '午餐'
  if (hour >= 15 && hour < 22) return '晚餐'
  return '夜宵'
}

export function getOrderSearchText (order: RuntimeOrder) {
  return normalizeSearchText([
    order.id,
    ...order.items.map(item => item.name),
    order.mealLabel,
    getOrderMealLabel(order),
    ORDER_STATUS_LABELS[order.status],
    order.submittedAt,
    order.createdAt,
    formatOrderDateTime(order.createdAt)
  ].join(' '))
}

export function formatOrderDateTime (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.trim()

  const dateText = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
  const timeText = `${padTime(date.getHours())}:${padTime(date.getMinutes())}`
  return `${dateText} ${timeText}`
}

function normalizeSearchText (value: string) {
  return value.trim().toLocaleLowerCase()
}

function padTime (value: number) {
  return String(value).padStart(2, '0')
}
