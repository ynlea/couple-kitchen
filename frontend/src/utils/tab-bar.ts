import { PRIMARY_TABS, type PrimaryTabKey } from '../constants/navigation'

export function normalizeTabRoute (route: string | undefined | null): string {
  return String(route || '').replace(/^\/+/, '').split(/[?#]/, 1)[0]
}

export function resolveTabKeyByRoute (route: string | undefined | null): PrimaryTabKey | null {
  const normalized = normalizeTabRoute(route)
  if (!normalized) return null
  return PRIMARY_TABS.find(tab => normalizeTabRoute(tab.route) === normalized)?.key ?? null
}

export interface TabSwitchControllerOptions {
  getCurrentRoute: () => string
  switchTab: (route: string) => Promise<unknown> | void
  onTapFeedback?: () => void
  onTargetChange?: (target: PrimaryTabKey | null) => void
  resetTimeoutMs?: number
}

/**
 * 底部导航切换状态机：
 * - 永远以当前页真实路由作为判定基准，避免主题切换后出现选中态错位或点不动。
 * - 乐观高亮只持续单次 switchTab 过程，并在结束、页面重新展示或超时后自动归零。
 */
export function createTabSwitchController (options: TabSwitchControllerOptions) {
  let pendingTarget: PrimaryTabKey | null = null
  let resetTimer: ReturnType<typeof setTimeout> | null = null
  const resetTimeoutMs = options.resetTimeoutMs ?? 600

  function setPending (next: PrimaryTabKey | null) {
    if (resetTimer) {
      clearTimeout(resetTimer)
      resetTimer = null
    }
    pendingTarget = next
    options.onTargetChange?.(next)
  }

  function clearPending () {
    if (pendingTarget !== null || resetTimer !== null) {
      setPending(null)
    }
  }

  function resolveActiveTab (pageTab: PrimaryTabKey): PrimaryTabKey {
    return pendingTarget ?? pageTab
  }

  async function selectTab (targetKey: PrimaryTabKey): Promise<boolean> {
    const target = PRIMARY_TABS.find(tab => tab.key === targetKey)
    if (!target) return false

    const activeRoute = normalizeTabRoute(options.getCurrentRoute())
    const targetRoute = normalizeTabRoute(target.route)
    if (activeRoute && activeRoute === targetRoute) {
      clearPending()
      return false
    }

    setPending(target.key)
    if (resetTimeoutMs > 0) {
      resetTimer = setTimeout(() => {
        pendingTarget = null
        resetTimer = null
        options.onTargetChange?.(null)
      }, resetTimeoutMs)
    }

    try {
      options.onTapFeedback?.()
    } catch {
      // 触感或订阅补齐异常不应阻塞导航切换
    }

    try {
      await options.switchTab(target.route)
      return true
    } catch {
      clearPending()
      return false
    } finally {
      clearPending()
    }
  }

  return {
    selectTab,
    clearPending,
    resolveActiveTab,
    getPendingTarget: () => pendingTarget
  }
}
