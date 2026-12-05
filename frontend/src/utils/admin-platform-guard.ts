import Taro from '@tarojs/taro'
import { useAuthStore } from '../stores/auth'
import { ensureMainPageAccess } from './auth-routing'

/** 校验当前登录用户是否为平台管理员，非管理员拦截并给出明确提示。 */
export async function ensurePlatformAdminAccess (): Promise<boolean> {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return false

  const authStore = useAuthStore()
  if (!authStore.accessToken) return false

  if (authStore.user?.platformRole !== 'admin') {
    // 命中非管理员时主动刷新一次会话，避免旧缓存导致刚升权或后端刚升级的管理员被误拦截
    try {
      await authStore.bootstrap({ force: true })
    } catch {
      // 网络波动时回退到当前会话状态继续判定
    }
  }

  if (authStore.user?.platformRole !== 'admin') {
    Taro.showToast({
      title: '需要平台管理员权限',
      icon: 'none',
      duration: 1800
    })
    return false
  }

  return true
}
