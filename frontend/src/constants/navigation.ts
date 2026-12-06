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
export const SHOPPING_LIST_ROUTE = '/pages-tools/shopping-list/index'
export const OUR_RECORDS_ROUTE = '/pages-profile/our-records/index'
export const HOUSEHOLD_MANAGEMENT_ROUTE = '/pages-profile/household-management/index'
export const PREFERENCES_ROUTE = '/pages-profile/preferences/index'
export const PROFILE_THEME_ROUTE = '/pages-profile/theme/index'
export const PROFILE_REMINDERS_ROUTE = '/pages-profile/reminders/index'
export const PROFILE_ANNOUNCEMENTS_ROUTE = '/pages-profile/announcements/index'
export const DISH_DETAIL_ROUTE = '/pages-menu/dish-detail/index'
export const DISH_RECIPE_ROUTE = '/pages-menu/dish-recipe/index'
export const DISH_REVIEWS_ROUTE = '/pages-menu/dish-reviews/index'
export const COOKING_MODE_ROUTE = '/pages-menu/cooking-mode/index'
export const ORDER_DETAIL_ROUTE = '/pages-orders/order-detail/index'
export const ORDER_REVIEW_ROUTE = '/pages-orders/order-review/index'
export const JOURNAL_TIMELINE_ROUTE = '/pages-journal/timeline/index'
export const JOURNAL_TIMELINE_DETAIL_ROUTE = '/pages-journal/timeline-detail/index'
export const COUPLE_NOTES_ROUTE = '/pages-journal/notes/index'
export const WEEKLY_JOURNAL_ROUTE = '/pages-journal/weekly/index'
export const WEEKLY_JOURNAL_DETAIL_ROUTE = '/pages-journal/weekly-detail/index'
export const ANNIVERSARIES_ROUTE = '/pages-journal/anniversaries/index'
export const ADMIN_HUB_ROUTE = '/pages-admin/hub/index'
export const ADMIN_OPS_ROUTE = '/pages-admin/ops/index'
export const ADMIN_OPS_ACTIVITY_ROUTE = '/pages-admin/ops-activity/index'
export const ADMIN_OPS_SUBSCRIPTIONS_ROUTE = '/pages-admin/ops-subscriptions/index'
export const ADMIN_OPS_SYSTEM_ROUTE = '/pages-admin/ops-system/index'
export const ADMIN_DISHES_ROUTE = '/pages-admin/dishes/index'
export const ADMIN_DISH_EDITOR_ROUTE = '/pages-admin/dish-editor/index'
export const ADMIN_RECIPE_EDITOR_ROUTE = '/pages-admin/recipe-editor/index'
export const ADMIN_CATEGORIES_ROUTE = '/pages-admin/categories/index'
export const ADMIN_ARCHIVE_ROUTE = '/pages-admin/archive/index'
export const ADMIN_OPEN_PLATFORM_ROUTE = '/pages-admin/open-platform/index'
export const ADMIN_OPEN_PLATFORM_DOCS_ROUTE = '/pages-admin/open-platform-docs/index'
export const ADMIN_PLATFORM_OVERVIEW_ROUTE = '/pages-admin/platform-overview/index'
export const ADMIN_PLATFORM_USERS_ROUTE = '/pages-admin/platform-users/index'
export const ADMIN_PLATFORM_HOUSEHOLDS_ROUTE = '/pages-admin/platform-households/index'
export const ADMIN_PLATFORM_ANNOUNCEMENTS_ROUTE = '/pages-admin/platform-announcements/index'
export const ADMIN_PLATFORM_AUDIT_ROUTE = '/pages-admin/platform-audit/index'

export function buildDishDetailRoute (dishId: string) {
  return `${DISH_DETAIL_ROUTE}?dishId=${encodeURIComponent(dishId)}`
}

export function buildDishRecipeRoute (dishId: string) {
  return `${DISH_RECIPE_ROUTE}?dishId=${encodeURIComponent(dishId)}`
}

export function buildSharedDishRecipeRoute (shareToken: string, dishId?: string) {
  const query = [`shareToken=${encodeURIComponent(shareToken)}`]
  if (dishId) query.push(`dishId=${encodeURIComponent(dishId)}`)
  return `${DISH_RECIPE_ROUTE}?${query.join('&')}`
}

export function buildDishReviewsRoute (dishId: string, rating?: DishReviewRating | null) {
  const query = [`dishId=${encodeURIComponent(dishId)}`]
  if (rating) query.push(`rating=${encodeURIComponent(rating)}`)
  return `${DISH_REVIEWS_ROUTE}?${query.join('&')}`
}

export function buildDishCookingRoute (dishId: string, servings?: number) {
  const query = [`dishId=${encodeURIComponent(dishId)}`]
  if (servings && servings > 0) query.push(`servings=${encodeURIComponent(String(servings))}`)
  return `${COOKING_MODE_ROUTE}?${query.join('&')}`
}

export function buildSharedDishCookingRoute (shareToken: string, servings?: number) {
  const query = [`shareToken=${encodeURIComponent(shareToken)}`]
  if (servings && servings > 0) query.push(`servings=${encodeURIComponent(String(servings))}`)
  return `${COOKING_MODE_ROUTE}?${query.join('&')}`
}

export function buildOrderCookingRoute (orderId: string, initialDishId?: string) {
  const query = [`orderId=${encodeURIComponent(orderId)}`]
  if (initialDishId) query.push(`dishId=${encodeURIComponent(initialDishId)}`)
  return `${COOKING_MODE_ROUTE}?${query.join('&')}`
}

export function buildAdminRecipeEditorRoute (dishId: string) {
  return `${ADMIN_RECIPE_EDITOR_ROUTE}?dishId=${encodeURIComponent(dishId)}`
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

export function buildAdminDishEditorRoute (
  options: { dishId?: string; cloneFromId?: string; categoryId?: string } = {}
) {
  const query: string[] = []
  if (options.dishId) query.push(`dishId=${encodeURIComponent(options.dishId)}`)
  if (options.cloneFromId) query.push(`cloneFromId=${encodeURIComponent(options.cloneFromId)}`)
  if (options.categoryId) query.push(`categoryId=${encodeURIComponent(options.categoryId)}`)
  return query.length > 0 ? `${ADMIN_DISH_EDITOR_ROUTE}?${query.join('&')}` : ADMIN_DISH_EDITOR_ROUTE
}

export const PRIMARY_TABS: NavigationItem[] = [
  { key: 'menu', label: '\u83dc\u5355', route: MENU_ROUTE, icon: 'menu' },
  { key: 'orders', label: '\u8ba2\u5355', route: ORDERS_ROUTE, icon: 'file' },
  { key: 'discover', label: '\u53d1\u73b0', route: DISCOVER_ROUTE, icon: 'compass' },
  { key: 'profile', label: '\u6211\u4eec', route: PROFILE_ROUTE, icon: 'profile' }
]
