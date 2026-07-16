import type { ThemePack } from '../types'
import { sakuraChrome } from './chrome'
import { sakuraHealthIcons } from './health-icons'
import { sakuraIcons } from './icons'
import { sakuraMeta } from './meta'

export const sakuraTheme: ThemePack = {
  meta: sakuraMeta,
  icons: sakuraIcons,
  healthIcons: sakuraHealthIcons,
  chrome: sakuraChrome,
  assetDelivery: { kind: 'bundled' }
}

export { sakuraChrome, sakuraHealthIcons, sakuraIcons, sakuraMeta }
