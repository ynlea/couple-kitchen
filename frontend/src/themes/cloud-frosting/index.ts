import type { ThemePack } from '../types'
import { cloudFrostingChrome } from './chrome'
import { cloudFrostingHealthIcons } from './health-icons'
import { cloudFrostingIcons } from './icons'
import { cloudFrostingMeta } from './meta'

export const CLOUD_FROSTING_ASSET_VERSION = '2026.12.05.1'

export const CLOUD_FROSTING_BOOTSTRAP_ICON_NAMES = [
  'menu',
  'history-file',
  'compass',
  'profile',
  'deco-cluster',
  'check-done'
] as const

export const cloudFrostingTheme: ThemePack = {
  meta: cloudFrostingMeta,
  icons: cloudFrostingIcons,
  healthIcons: cloudFrostingHealthIcons,
  chrome: cloudFrostingChrome,
  assetDelivery: {
    kind: 'remote',
    version: CLOUD_FROSTING_ASSET_VERSION,
    objectPrefix: 'theme-packs/cloud-frosting',
    bootstrapIconNames: CLOUD_FROSTING_BOOTSTRAP_ICON_NAMES
  }
}

export {
  cloudFrostingChrome,
  cloudFrostingHealthIcons,
  cloudFrostingIcons,
  cloudFrostingMeta
}
