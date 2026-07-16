import Taro from '@tarojs/taro'
import type { IconName } from '../constants/icons'
import type { HealthCycleIconName } from './health-icons'
import { getThemePack } from './registry'
import { themePackCache } from './theme-pack-cache-taro'
import { getThemeAssetFileName } from './theme-pack-manifest'
import type { ThemeName } from './types'

/**
 * Subpackage-local icon roots keyed by IconName.
 * When the current route is inside that subpackage, resolve to the local asset path
 * under /<root>/assets/theme/<theme>/icons/ so multi-theme switching works.
 */
const SUBPACKAGE_ICON_ROOTS: Partial<Record<IconName, string>> = {
  'journal-timeline': 'pages-journal',
  'date-wish-list': 'pages-journal',
  'memory-book-pdf': 'pages-journal',
  'wish-completed': 'pages-journal',
  'memory-book-download': 'pages-journal',
  'deco-journal-tape': 'pages-journal',
  refresh: 'pages-journal',
  'wechat-reminder-bell': 'pages-profile',
  'medicine-restock-reminder': 'pages-profile',
  'email-bind': 'pages-profile',
  'web-login-confirm': 'pages-profile',
  'email-verification': 'pages-profile',
  'show-password': 'pages-profile',
  'hide-password': 'pages-profile',
  'theme-sun': 'pages-profile',
  'deco-branch': 'pages-profile',
  toolbox: 'pages-tools',
  'upload-image': 'pages-tools'
}

function subpackageThemeIconPath (root: string, theme: ThemeName, fileName: string) {
  return `/${root}/assets/theme/${theme}/icons/${fileName}`
}

/**
 * Resolve a semantic icon for the current theme.
 * No cross-theme fallback: missing mapping must fail at compile time via Record<IconName, string>.
 */
export function resolveThemeIcon (theme: ThemeName, name: IconName): string {
  const pack = getThemePack(theme)
  const mainPath = pack.icons[name]

  if (!mainPath) {
    throw new Error(`[theme] Missing icon "${name}" in theme "${theme}"`)
  }

  const fileName = getThemeAssetFileName(mainPath)
  if (pack.assetDelivery.kind === 'remote') {
    const localPath = themePackCache.getLocalFilePath(pack, fileName)
    if (localPath) return localPath
    if (pack.assetDelivery.bootstrapIconNames.includes(name)) return mainPath
    throw new Error(`[theme] Remote theme "${theme}" is not ready for icon "${name}".`)
  }

  const root = SUBPACKAGE_ICON_ROOTS[name]
  if (!root) return mainPath

  try {
    const pages = Taro.getCurrentPages()
    const route = pages[pages.length - 1]?.route ?? ''
    if (route.startsWith(`${root}/`)) {
      return subpackageThemeIconPath(root, theme, fileName)
    }
  } catch {
    return mainPath
  }

  return mainPath
}

/**
 * Resolve a health-cycle icon for the current theme.
 * Always served from the health subpackage under a per-theme directory
 * (keeps main package small; still switches with theme).
 */
export function resolveHealthCycleIcon (theme: ThemeName, name: HealthCycleIconName): string {
  const pack = getThemePack(theme)
  const mainPath = pack.healthIcons[name]

  if (!mainPath) {
    throw new Error(`[theme] Missing health icon "${name}" in theme "${theme}"`)
  }

  const fileName = getThemeAssetFileName(mainPath)
  if (pack.assetDelivery.kind === 'remote') {
    const localPath = themePackCache.getLocalFilePath(pack, fileName)
    if (localPath) return localPath
    throw new Error(`[theme] Remote theme "${theme}" is not ready for health icon "${name}".`)
  }

  return subpackageThemeIconPath('pages-health', theme, fileName)
}
