import type { ThemeName, ThemePack } from './types'
import { sakuraTheme } from './sakura'
import { warmCreamTheme } from './warm-cream'

/**
 * Registered theme packs.
 * Adding a theme: provide a complete pack under themes/<name>/ and register it here.
 */
export const THEME_PACKS: Record<ThemeName, ThemePack> = {
  sakura: sakuraTheme,
  'warm-cream': warmCreamTheme
}

export function getThemePack (theme: ThemeName): ThemePack {
  const pack = THEME_PACKS[theme]
  if (!pack) {
    throw new Error(`[theme] Theme pack not registered: ${theme}`)
  }
  return pack
}

export function getRegisteredThemeNames (): ThemeName[] {
  return Object.keys(THEME_PACKS) as ThemeName[]
}
