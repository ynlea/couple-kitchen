import Taro from '@tarojs/taro'
import { DEFAULT_THEME, THEME_STORAGE_KEY, type ThemeName } from '../constants/theme'
import { getRegisteredThemeNames, getThemePack } from '../themes/registry'

export interface PageThemeMetaPayload {
  theme: ThemeName
  bg: string
  bgBottom: string
  textStyle: 'dark' | 'light'
  pageStyle: string
}

interface MiniProgramPageInstance {
  route?: string
  data?: Record<string, unknown>
  setData?: (data: Record<string, unknown>) => void
  __ckLastMetaTheme?: ThemeName
}

export function resolveStoredActiveTheme (): ThemeName {
  try {
    const stored = Taro.getStorageSync(THEME_STORAGE_KEY)
    if (typeof stored === 'string' && getRegisteredThemeNames().includes(stored as ThemeName)) {
      return stored as ThemeName
    }
  } catch {
    // Fall back to default theme when storage is unavailable.
  }
  return DEFAULT_THEME
}

export function buildThemePageMeta (theme: ThemeName): PageThemeMetaPayload {
  const chrome = getThemePack(theme).chrome
  return {
    theme,
    bg: chrome.bg,
    bgBottom: chrome.paperWarm,
    textStyle: chrome.isDark ? 'light' : 'dark',
    pageStyle: `background-color:${chrome.bg};color:${chrome.text};`
  }
}

export function syncPageInstanceMeta (
  page: MiniProgramPageInstance | null | undefined,
  theme: ThemeName
) {
  if (!page || typeof page.setData !== 'function') return
  if (page.__ckLastMetaTheme === theme) return
  page.__ckLastMetaTheme = theme
  try {
    page.setData({
      __ckPageMeta: buildThemePageMeta(theme)
    })
  } catch {
    // Best-effort: page may already be unloading.
  }
}

export function syncNativeWindowChrome (theme: ThemeName) {
  const chrome = getThemePack(theme).chrome
  try {
    Taro.setNavigationBarColor({
      frontColor: chrome.isDark ? '#ffffff' : '#000000',
      backgroundColor: chrome.bg
    })
  } catch {
    // Ignore in environments without native navigation bar APIs.
  }
  try {
    Taro.setBackgroundColor({
      backgroundColor: chrome.bg,
      backgroundColorTop: chrome.bg,
      backgroundColorBottom: chrome.paperWarm
    })
  } catch {
    // Ignore in environments without native background color APIs.
  }
  try {
    Taro.setBackgroundTextStyle({
      textStyle: chrome.isDark ? 'light' : 'dark'
    })
  } catch {
    // Ignore unsupported platforms.
  }
}

export function syncCurrentPageThemeChrome (theme: ThemeName) {
  try {
    const pages = Taro.getCurrentPages() as unknown as MiniProgramPageInstance[]
    const topPage = pages.length ? pages[pages.length - 1] : null
    syncPageInstanceMeta(topPage, theme)
  } catch {
    // Ignore when page stack is not ready yet.
  }
  syncNativeWindowChrome(theme)
}

/** 主题切换后立即刷新页面栈中全部已挂载页面的 <page-meta> 与当前窗口原生底色。 */
export function syncAllPagesThemeChrome (theme: ThemeName) {
  try {
    const pages = Taro.getCurrentPages() as unknown as MiniProgramPageInstance[]
    for (const page of pages) {
      syncPageInstanceMeta(page, theme)
    }
  } catch {
    // Ignore when page stack is unavailable.
  }
  syncNativeWindowChrome(theme)
}
