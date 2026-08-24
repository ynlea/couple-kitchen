import Taro from '@tarojs/taro'
import { HOUSEHOLD_ROUTE, LOGIN_ROUTE, MENU_ROUTE } from '../constants/navigation'
import { ApiError } from '../services/http'
import { useAuthStore } from '../stores/auth'
import { useAnnouncementsStore } from '../stores/announcements'
import { replaceAppRoute } from './navigation'

export async function ensureMainPageAccess (options: { allowGuest?: boolean } = {}) {
  const authStore = useAuthStore()
  await bootstrapWithFallback(authStore)

  if (!authStore.isAuthenticated) {
    // 游客可浏览页:放行,由页面自行进入游客渲染分支(不发任何鉴权请求)
    if (options.allowGuest) return true

    redirectTo(LOGIN_ROUTE)
    return false
  }

  if (!authStore.hasHousehold) {
    redirectTo(HOUSEHOLD_ROUTE)
    return false
  }

  if (authStore.isAuthenticated) {
    void useAnnouncementsStore().checkForCurrentAnnouncement()
  }
  return true
}

export async function ensureLoginPageRedirect () {
  const authStore = useAuthStore()
  await bootstrapWithFallback(authStore)

  if (authStore.isAuthenticated && authStore.hasHousehold) {
    redirectTo(MENU_ROUTE)
    return false
  }

  if (authStore.isAuthenticated && !authStore.hasHousehold) {
    redirectTo(HOUSEHOLD_ROUTE)
    return false
  }

  return true
}

export async function ensureHouseholdPageAccess () {
  const authStore = useAuthStore()
  await bootstrapWithFallback(authStore)

  if (!authStore.isAuthenticated) {
    redirectTo(LOGIN_ROUTE)
    return false
  }

  if (authStore.hasHousehold) {
    redirectTo(MENU_ROUTE)
    return false
  }

  return true
}

export function routeAfterAuthState () {
  const authStore = useAuthStore()

  if (!authStore.isAuthenticated) {
    redirectTo(LOGIN_ROUTE)
    return
  }

  redirectTo(authStore.hasHousehold ? MENU_ROUTE : HOUSEHOLD_ROUTE)
}

async function bootstrapWithFallback (authStore: ReturnType<typeof useAuthStore>) {
  try {
    await authStore.bootstrap()
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) {
      authStore.clearSession()
      return
    }

    Taro.showToast({
      title: '连接服务失败',
      icon: 'none'
    })
  }
}

function redirectTo (url: string) {
  if (getCurrentRoute() === url) return
  void replaceAppRoute(url)
}

function getCurrentRoute () {
  const pages = Taro.getCurrentPages()
  const currentPage = pages[pages.length - 1] as { route?: string } | undefined
  return currentPage?.route ? `/${currentPage.route}` : ''
}
