import type { ThemePack } from '../types'
import { moonTuantuanChrome } from './chrome'
import { moonTuantuanHealthIcons } from './health-icons'
import { moonTuantuanIcons } from './icons'
import { moonTuantuanMeta } from './meta'

export const MOON_TUANTUAN_ASSET_VERSION = '2026.07.18.1'

export const MOON_TUANTUAN_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const moonTuantuanTheme: ThemePack = {
  meta: moonTuantuanMeta,
  icons: moonTuantuanIcons,
  healthIcons: moonTuantuanHealthIcons,
  chrome: moonTuantuanChrome,
  assetDelivery: {
    kind: 'remote',
    version: MOON_TUANTUAN_ASSET_VERSION,
    objectPrefix: 'theme-packs/moon-tuantuan',
    bootstrapIconNames: MOON_TUANTUAN_BOOTSTRAP_ICON_NAMES
  }
}

export {
  moonTuantuanChrome,
  moonTuantuanHealthIcons,
  moonTuantuanIcons,
  moonTuantuanMeta
}
