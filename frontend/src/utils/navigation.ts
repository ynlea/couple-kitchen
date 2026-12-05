import Taro from '@tarojs/taro'
import {
  DISCOVER_ROUTE,
  MENU_ROUTE,
  ORDERS_ROUTE,
  PROFILE_ROUTE
} from '../constants/navigation'
import { usePrimaryTabStore } from '../stores/primary-tab'
import { normalizeTabRoute, resolveTabKeyByRoute } from './tab-bar'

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
  const targetTab = resolveTabKeyByRoute(url) ?? 'menu'
  usePrimaryTabStore().setActiveTab(targetTab)

  const homeRoute = normalizeTabRoute(MENU_ROUTE)
  try {
    const pages = Taro.getCurrentPages()
    const currentRoute = pages.length ? normalizeTabRoute(pages[pages.length - 1]?.route) : ''
    if (currentRoute === homeRoute) {
      return Promise.resolve()
    }

    const homeIndex = pages.findIndex(page => normalizeTabRoute(page.route) === homeRoute)
    if (homeIndex !== -1) {
      const delta = pages.length - 1 - homeIndex
      if (delta > 0) {
        return Taro.navigateBack({ delta })
      }
      return Promise.resolve()
    }
  } catch {
    // Fall through to reLaunch when page stack is unavailable.
  }

  return Taro.reLaunch({ url: MENU_ROUTE })
}

export function replaceAppRoute (url: string) {
  if (isPrimaryTabRoute(url)) {
    return switchPrimaryTab(url.split(/[?#]/, 1)[0] as PrimaryTabRoute)
  }
  return Taro.redirectTo({ url })
}
