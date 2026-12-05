import type { ThemePack } from '../types'
import { moonlitPearlChrome } from './chrome'
import { moonlitPearlHealthIcons } from './health-icons'
import { moonlitPearlIcons } from './icons'
import { moonlitPearlMeta } from './meta'

export const MOONLIT_PEARL_ASSET_VERSION = '2026.12.05.1'

export const MOONLIT_PEARL_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const moonlitPearlTheme: ThemePack = {
  meta: moonlitPearlMeta,
  icons: moonlitPearlIcons,
  healthIcons: moonlitPearlHealthIcons,
  chrome: moonlitPearlChrome,
  assetDelivery: {
    kind: 'remote',
    version: MOONLIT_PEARL_ASSET_VERSION,
    objectPrefix: 'theme-packs/moonlit-pearl',
    bootstrapIconNames: MOONLIT_PEARL_BOOTSTRAP_ICON_NAMES
  }
}

export {
  moonlitPearlChrome,
  moonlitPearlHealthIcons,
  moonlitPearlIcons,
  moonlitPearlMeta
}
