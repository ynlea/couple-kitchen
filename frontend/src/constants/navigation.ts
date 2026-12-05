import type { IconName } from './icons'

import type { DishReviewRating } from '../types/dish-review'

export type PrimaryTabKey = 'menu' | 'orders' | 'discover' | 'profile'

export interface NavigationItem {
  key: PrimaryTabKey
  label: string
  route: string
  icon: IconName
}

export const LOGIN_ROUTE = '/pages/login/index'
export const HOUSEHOLD_ROUTE = '/pages-aux/household/index'
export const MENU_ROUTE = '/pages/menu/index'
export const ORDERS_ROUTE = '/pages/orders/index'
export const DISCOVER_ROUTE = '/pages/discover/index'
export const PROFILE_ROUTE = '/pages/profile/index'
export const KITCHEN_ROUTE = '/pages-aux/kitchen/index'
export const TOOLBOX_ROUTE = '/pages-tools/toolbox/index'
export const MEDICINE_CALCULATOR_ROUTE = '/pages-tools/medicine-calculator/index'
export const MEDICINE_PURCHASE_LIST_ROUTE = '/pages-tools/medicine-purchase-list/index'
export const HEALTH_CYCLE_ROUTE = '/pages-health/health-cycle/index'
export const HEALTH_CYCLE_TRENDS_ROUTE = '/pages-health/health-cycle/trends/index'
export const HEALTH_CYCLE_SETTINGS_ROUTE = '/pages-health/health-cycle/settings/index'
export const SKY_WINGS_ROUTE = '/pages-tools/sky-wings/index'
export const OUR_RECORDS_ROUTE = '/pages-profile/our-records/index'
export const HOUSEHOLD_MANAGEMENT_ROUTE = '/pages-profile/household-management/index'
export const PREFERENCES_ROUTE = '/pages-profile/preferences/index'
export const PROFILE_THEME_ROUTE = '/pages-profile/theme/index'
export const PROFILE_REMINDERS_ROUTE = '/pages-profile/reminders/index'
export const PROFILE_BIND_EMAIL_ROUTE = '/pages-profile/bind-email/index'
export const PROFILE_WEB_LOGIN_CONFIRM_ROUTE = '/pages-profile/web-login-confirm/index'
export const PROFILE_ANNOUNCEMENTS_ROUTE = '/pages-profile/announcements/index'
export const DISH_DETAIL_ROUTE = '/pages-menu/dish-detail/index'
export const DISH_REVIEWS_ROUTE = '/pages-menu/dish-reviews/index'
export const ORDER_DETAIL_ROUTE = '/pages-orders/order-detail/index'
export const ORDER_REVIEW_ROUTE = '/pages-orders/order-review/index'
export const JOURNAL_TIMELINE_ROUTE = '/pages-journal/timeline/index'
export const JOURNAL_TIMELINE_DETAIL_ROUTE = '/pages-journal/timeline-detail/index'
export const COUPLE_NOTES_ROUTE = '/pages-journal/notes/index'
export const WEEKLY_JOURNAL_ROUTE = '/pages-journal/weekly/index'
export const WEEKLY_JOURNAL_DETAIL_ROUTE = '/pages-journal/weekly-detail/index'
export const ANNIVERSARIES_ROUTE = '/pages-journal/anniversaries/index'

export function buildDishDetailRoute (dishId: string) {
  return `${DISH_DETAIL_ROUTE}?dishId=${encodeURIComponent(dishId)}`
}

export function buildDishReviewsRoute (dishId: string, rating?: DishReviewRating | null) {
  const query = [`dishId=${encodeURIComponent(dishId)}`]
  if (rating) query.push(`rating=${encodeURIComponent(rating)}`)
  return `${DISH_REVIEWS_ROUTE}?${query.join('&')}`
}

export function buildOrderDetailRoute (orderId: string) {
  return `${ORDER_DETAIL_ROUTE}?orderId=${encodeURIComponent(orderId)}`
}

export function buildOrderReviewRoute (orderId: string, orderItemId: string) {
  return `${ORDER_REVIEW_ROUTE}?orderId=${encodeURIComponent(orderId)}&orderItemId=${encodeURIComponent(orderItemId)}`
}

export function buildJournalTimelineDetailRoute (eventId: string) {
  return `${JOURNAL_TIMELINE_DETAIL_ROUTE}?eventId=${encodeURIComponent(eventId)}`
}

export function buildWeeklyJournalDetailRoute (journalId: string) {
  return `${WEEKLY_JOURNAL_DETAIL_ROUTE}?id=${encodeURIComponent(journalId)}`
}

export function buildCurrentWeeklyJournalRoute () {
  return `${WEEKLY_JOURNAL_DETAIL_ROUTE}?mode=current`
}

export const PRIMARY_TABS: NavigationItem[] = [
  { key: 'menu', label: '\u83dc\u5355', route: MENU_ROUTE, icon: 'menu' },
  { key: 'orders', label: '\u8ba2\u5355', route: ORDERS_ROUTE, icon: 'file' },
  { key: 'discover', label: '\u53d1\u73b0', route: DISCOVER_ROUTE, icon: 'compass' },
  { key: 'profile', label: '\u6211\u4eec', route: PROFILE_ROUTE, icon: 'profile' }
]
