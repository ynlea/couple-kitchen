import type { ThemePack } from '../types'
import { retroPixelChrome } from './chrome'
import { retroPixelHealthIcons } from './health-icons'
import { retroPixelIcons } from './icons'
import { retroPixelMeta } from './meta'

export const RETRO_PIXEL_ASSET_VERSION = '2026.12.05.1'

export const RETRO_PIXEL_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const retroPixelTheme: ThemePack = {
  meta: retroPixelMeta,
  icons: retroPixelIcons,
  healthIcons: retroPixelHealthIcons,
  chrome: retroPixelChrome,
  assetDelivery: {
    kind: 'remote',
    version: RETRO_PIXEL_ASSET_VERSION,
    objectPrefix: 'theme-packs/retro-pixel',
    bootstrapIconNames: RETRO_PIXEL_BOOTSTRAP_ICON_NAMES
  }
}

export {
  retroPixelChrome,
  retroPixelHealthIcons,
  retroPixelIcons,
  retroPixelMeta
}
