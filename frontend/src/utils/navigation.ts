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
  setData: (data: { current: PrimaryTabKey }) => void
}

interface PrimaryTabPageInstance {
  getTabBar?: () => CustomTabBarInstance | null
}

export function syncCustomTabBar (current: PrimaryTabKey) {
  const pages = Taro.getCurrentPages()
  const page = pages[pages.length - 1] as unknown as PrimaryTabPageInstance | undefined

  try {
    page?.getTabBar?.()?.setData({ current })
  } catch {
    // The tab bar may not be attached during an authentication redirect.
  }
}

export function replaceAppRoute (url: string) {
  if (isPrimaryTabRoute(url)) {
    return switchPrimaryTab(url.split(/[?#]/, 1)[0] as PrimaryTabRoute)
  }
  return Taro.redirectTo({ url })
}
