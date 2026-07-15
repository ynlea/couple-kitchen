import type { IconName } from '../constants/icons'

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
 * `icons` must be a complete Record — missing icons fail TypeScript compile.
 */
export interface ThemePack {
  meta: ThemeMeta
  icons: Record<IconName, string>
}
