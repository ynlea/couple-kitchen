import type { ThemePack } from '../types'
import { sakuraHealthIcons } from './health-icons'
import { sakuraIcons } from './icons'
import { sakuraMeta } from './meta'

export const sakuraTheme: ThemePack = {
  meta: sakuraMeta,
  icons: sakuraIcons,
  healthIcons: sakuraHealthIcons
}

export { sakuraHealthIcons, sakuraIcons, sakuraMeta }
