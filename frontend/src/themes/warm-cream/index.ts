import type { ThemePack } from '../types'
import { warmCreamChrome } from './chrome'
import { warmCreamHealthIcons } from './health-icons'
import { warmCreamIcons } from './icons'
import { warmCreamMeta } from './meta'

export const WARM_CREAM_ASSET_VERSION = '2026.07.16.1'

export const WARM_CREAM_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const warmCreamTheme: ThemePack = {
  meta: warmCreamMeta,
  icons: warmCreamIcons,
  healthIcons: warmCreamHealthIcons,
  chrome: warmCreamChrome,
  assetDelivery: {
    kind: 'remote',
    version: WARM_CREAM_ASSET_VERSION,
    objectPrefix: 'theme-packs/warm-cream',
    bootstrapIconNames: WARM_CREAM_BOOTSTRAP_ICON_NAMES
  }
}

export { warmCreamChrome, warmCreamHealthIcons, warmCreamIcons, warmCreamMeta }
