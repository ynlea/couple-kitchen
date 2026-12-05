import type { IconName } from '../constants/icons'
import type { ThemeChromeColors } from './chrome'
import type { HealthCycleIconName } from './health-icons'

/**
 * Registered theme identifiers.
 * Only themes with a complete resource pack should appear here.
 */
export type ThemeName = 'sakura' | 'cloud-frosting' | 'starry-taro' | 'moonlit-pearl' | 'retro-pixel'

export interface ThemeMeta {
  name: ThemeName
  label: string
  description: string
  className: `theme-${ThemeName}`
  previewIcon: IconName
}

export interface BundledThemeAssetDelivery {
  kind: 'bundled'
}

export interface RemoteThemeAssetDelivery {
  kind: 'remote'
  /** Immutable asset version. Bump whenever any runtime icon changes. */
  version: string
  /** Object-storage prefix before the version segment. */
  objectPrefix: string
  /** Small icons copied into the main package for previews and native tabs. */
  bootstrapIconNames: readonly IconName[]
}

export type ThemeAssetDelivery = BundledThemeAssetDelivery | RemoteThemeAssetDelivery

/**
 * Theme resource pack contract.
 * `icons` / `healthIcons` / `chrome` must be complete — missing keys fail TypeScript compile.
 * No cross-theme fallback at runtime.
 */
export interface ThemePack {
  meta: ThemeMeta
  icons: Record<IconName, string>
  /** Health-cycle feature icons; shipped under pages-health, resolved per theme. */
  healthIcons: Record<HealthCycleIconName, string>
  /** JS-readable chrome for native APIs / canvas / tab-bar docs. Sync with tokens.scss. */
  chrome: ThemeChromeColors
  /** Runtime delivery mode. Only the default theme may ship a complete bundled pack. */
  assetDelivery: ThemeAssetDelivery
}
