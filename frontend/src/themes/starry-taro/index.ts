import type { ThemePack } from '../types'
import { starryTaroChrome } from './chrome'
import { starryTaroHealthIcons } from './health-icons'
import { starryTaroIcons } from './icons'
import { starryTaroMeta } from './meta'

export const STARRY_TARO_ASSET_VERSION = '2026.12.05.1'

export const STARRY_TARO_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const starryTaroTheme: ThemePack = {
  meta: starryTaroMeta,
  icons: starryTaroIcons,
  healthIcons: starryTaroHealthIcons,
  chrome: starryTaroChrome,
  assetDelivery: {
    kind: 'remote',
    version: STARRY_TARO_ASSET_VERSION,
    objectPrefix: 'theme-packs/starry-taro',
    bootstrapIconNames: STARRY_TARO_BOOTSTRAP_ICON_NAMES
  }
}

export {
  starryTaroChrome,
  starryTaroHealthIcons,
  starryTaroIcons,
  starryTaroMeta
}
