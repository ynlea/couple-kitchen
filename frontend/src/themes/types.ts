import type { IconName } from '../constants/icons'
import type { HealthCycleIconName } from './health-icons'

/**
 * Registered theme identifiers.
 * Only themes with a complete resource pack should appear here.
 */
export type ThemeName = 'sakura'

export interface ThemeMeta {
  name: ThemeName
  label: string
  description: string
  className: `theme-${ThemeName}`
  previewIcon: IconName
}

/**
 * Theme resource pack contract.
 * `icons` / `healthIcons` must be complete Records — missing keys fail TypeScript compile.
 * No cross-theme fallback at runtime.
 */
export interface ThemePack {
  meta: ThemeMeta
  icons: Record<IconName, string>
  /** Health-cycle feature icons; shipped under pages-health, resolved per theme. */
  healthIcons: Record<HealthCycleIconName, string>
}
