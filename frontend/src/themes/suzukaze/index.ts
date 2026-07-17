import type { ThemePack } from '../types'
import { suzukazeChrome } from './chrome'
import { suzukazeHealthIcons } from './health-icons'
import { suzukazeIcons } from './icons'
import { suzukazeMeta } from './meta'

export const SUZUKAZE_ASSET_VERSION = '2026.07.17.1'

export const SUZUKAZE_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const suzukazeTheme: ThemePack = {
  meta: suzukazeMeta,
  icons: suzukazeIcons,
  healthIcons: suzukazeHealthIcons,
  chrome: suzukazeChrome,
  assetDelivery: {
    kind: 'remote',
    version: SUZUKAZE_ASSET_VERSION,
    objectPrefix: 'theme-packs/suzukaze',
    bootstrapIconNames: SUZUKAZE_BOOTSTRAP_ICON_NAMES
  }
}

export { suzukazeChrome, suzukazeHealthIcons, suzukazeIcons, suzukazeMeta }
