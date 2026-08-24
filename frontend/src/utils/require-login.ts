import Taro from '@tarojs/taro'
import { useAuthStore } from '../stores/auth'
import { useThemeStore } from '../stores/theme'
import { routeAfterAuthState } from './auth-routing'
import { prefetchSubscriptionGrants } from './subscription-topup'

/**
 * 游客触发写操作时的统一动作守卫。
 * 返回 true=已认证且已加入家庭,可继续执行原操作;
 * 返回 false=用户取消 / 登录失败 / 登录后尚未加入家庭(已路由到家庭页)。
 */
export async function requireLogin (featureLabel?: string): Promise<boolean> {
  const authStore = useAuthStore()

  if (authStore.isAuthenticated && authStore.hasHousehold) return true

  const themeStore = useThemeStore()
  const content = featureLabel ? `登录后就可以${featureLabel}啦` : '登录后就可以开始使用啦'
  const modalResult = await Taro.showModal({
    title: '先登录一下',
    content,
    confirmText: '微信登录',
    cancelText: '再逛逛',
    confirmColor: themeStore.chrome.confirm
  })

  if (!modalResult.confirm) return false

  try {
    await authStore.loginWithWechat()
  } catch {
    Taro.showToast({
      title: '登录失败，请稍后再试',
      icon: 'none'
    })
    return false
  }

  void prefetchSubscriptionGrants({ force: true })
  routeAfterAuthState()

  // 无家庭时已跳转家庭创建页,调用方不应继续执行写操作
  return authStore.hasHousehold
}
