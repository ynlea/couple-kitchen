export type PrimaryTabKey = 'menu' | 'orders' | 'discover' | 'profile'

export interface NavigationItem {
  key: PrimaryTabKey
  label: string
  route: string
  icon: string
}

export const PRIMARY_TABS: NavigationItem[] = [
  { key: 'menu', label: '菜单', route: '/pages/menu/index', icon: '🍽' },
  { key: 'orders', label: '订单', route: '/pages/orders/index', icon: '🧾' },
  { key: 'discover', label: '发现', route: '/pages/discover/index', icon: '🧭' },
  { key: 'profile', label: '我的', route: '/pages/profile/index', icon: '👤' }
]

export const KITCHEN_ROUTE = '/pages/kitchen/index'
