import Taro from '@tarojs/taro'
import {
  DISCOVER_ROUTE,
  MENU_ROUTE,
  ORDERS_ROUTE,
  PROFILE_ROUTE,
  type PrimaryTabKey
} from '../constants/navigation'

export const PRIMARY_TAB_ROUTES = [
  MENU_ROUTE,
  ORDERS_ROUTE,
  DISCOVER_ROUTE,
  PROFILE_ROUTE
] as const

export type PrimaryTabRoute = typeof PRIMARY_TAB_ROUTES[number]

export function isPrimaryTabRoute (url: string): url is PrimaryTabRoute {
  const route = url.split(/[?#]/, 1)[0]
  return PRIMARY_TAB_ROUTES.some(item => item === route)
}

export function switchPrimaryTab (url: PrimaryTabRoute) {
  return Taro.switchTab({ url })
}

interface CustomTabBarInstance {
  setData: (data: { current?: PrimaryTabKey; theme?: string; tabs?: unknown[] }) => void
  syncTheme?: () => void
}

interface PrimaryTabPageInstance {
  getTabBar?: () => CustomTabBarInstance | null
}

function findAttachedCustomTabBar (): CustomTabBarInstance | null {
  const pages = Taro.getCurrentPages() as unknown as PrimaryTabPageInstance[]
  for (let index = pages.length - 1; index >= 0; index -= 1) {
    try {
      const tabBar = pages[index]?.getTabBar?.()
      if (tabBar) return tabBar
    } catch {
      // Keep scanning; tab bar may only exist on primary tab pages.
    }
  }
  return null
}

export function syncCustomTabBar (current: PrimaryTabKey) {
  try {
    findAttachedCustomTabBar()?.setData({ current })
  } catch {
    // The tab bar may not be attached during an authentication redirect.
  }
}

/** Refresh native custom-tab-bar icons after theme storage changes. */
export function syncCustomTabBarTheme () {
  try {
    const tabBar = findAttachedCustomTabBar()
    if (!tabBar) return
    if (typeof tabBar.syncTheme === 'function') {
      tabBar.syncTheme()
      return
    }
  } catch {
    // Theme page may sit outside tab pages; show() will re-sync later.
  }
}

export function replaceAppRoute (url: string) {
  if (isPrimaryTabRoute(url)) {
    return switchPrimaryTab(url.split(/[?#]/, 1)[0] as PrimaryTabRoute)
  }
  return Taro.redirectTo({ url })
}
