import type { IconName } from './icons'

export type PrimaryTabKey = 'menu' | 'orders' | 'discover' | 'profile'

export interface NavigationItem {
  key: PrimaryTabKey
  label: string
  route: string
  icon: IconName
}

export const LOGIN_ROUTE = '/pages/login/index'
export const HOUSEHOLD_ROUTE = '/pages/household/index'
export const MENU_ROUTE = '/pages/menu/index'
export const ORDERS_ROUTE = '/pages/orders/index'
export const DISCOVER_ROUTE = '/pages/discover/index'
export const PROFILE_ROUTE = '/pages/profile/index'
export const KITCHEN_ROUTE = '/pages/kitchen/index'

export const PRIMARY_TABS: NavigationItem[] = [
  { key: 'menu', label: '菜单', route: MENU_ROUTE, icon: 'menu' },
  { key: 'orders', label: '订单', route: ORDERS_ROUTE, icon: 'file' },
  { key: 'discover', label: '发现', route: DISCOVER_ROUTE, icon: 'compass' },
  { key: 'profile', label: '我们', route: PROFILE_ROUTE, icon: 'profile' }
]
