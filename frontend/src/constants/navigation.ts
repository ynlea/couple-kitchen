import type { IconName } from './icons'

export type PrimaryTabKey = 'menu' | 'orders' | 'discover' | 'profile'

export interface NavigationItem {
  key: PrimaryTabKey
  label: string
  route: string
  icon: IconName
}

export const PRIMARY_TABS: NavigationItem[] = [
  { key: 'menu', label: '菜单', route: '/pages/menu/index', icon: 'menu' },
  { key: 'orders', label: '订单', route: '/pages/orders/index', icon: 'file' },
  { key: 'discover', label: '发现', route: '/pages/discover/index', icon: 'compass' },
  { key: 'profile', label: '我的', route: '/pages/profile/index', icon: 'profile' }
]

export const KITCHEN_ROUTE = '/pages/kitchen/index'
