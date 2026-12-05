import type { ThemeName, ThemePack } from './types'
import type { IconName } from '../constants/icons'
import { sakuraTheme } from './sakura'
import { cloudFrostingTheme } from './cloud-frosting'
import { starryTaroTheme } from './starry-taro'
import { moonlitPearlTheme } from './moonlit-pearl'
import { retroPixelTheme } from './retro-pixel'

/**
 * Registered theme packs.
 * Adding a theme: provide a complete pack under themes/<name>/ and register it here.
 */
export const THEME_PACKS: Record<ThemeName, ThemePack> = {
  sakura: sakuraTheme,
  'cloud-frosting': cloudFrostingTheme,
  'starry-taro': starryTaroTheme,
  'moonlit-pearl': moonlitPearlTheme,
  'retro-pixel': retroPixelTheme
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

const REQUIRED_REMOTE_BOOTSTRAP_ICONS: readonly IconName[] = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'check-done'
]

/** Enforce the project rule: one bundled default theme, every other theme remote. */
export function assertThemeAssetDeliveryPolicy (defaultTheme: ThemeName) {
  getRegisteredThemeNames().forEach(theme => {
    const pack = getThemePack(theme)
    if (theme === defaultTheme) {
      if (pack.assetDelivery.kind !== 'bundled') {
        throw new Error(`[theme] Default theme "${theme}" must use bundled assets.`)
      }
      return
    }

    if (pack.assetDelivery.kind !== 'remote') {
      throw new Error(`[theme] Non-default theme "${theme}" must use remote assets.`)
    }
    const delivery = pack.assetDelivery
    const required = [...REQUIRED_REMOTE_BOOTSTRAP_ICONS, pack.meta.previewIcon]
    const missing = required.filter(name => !delivery.bootstrapIconNames.includes(name))
    if (missing.length) {
      throw new Error(`[theme] Remote theme "${theme}" is missing bootstrap icons: ${missing.join(', ')}`)
    }
  })
}
