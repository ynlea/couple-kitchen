import type { ThemePack } from '../types'
import { warmCreamChrome } from './chrome'
import { warmCreamHealthIcons } from './health-icons'
import { warmCreamIcons } from './icons'
import { warmCreamMeta } from './meta'

export const warmCreamTheme: ThemePack = {
  meta: warmCreamMeta,
  icons: warmCreamIcons,
  healthIcons: warmCreamHealthIcons,
  chrome: warmCreamChrome
}

export { warmCreamChrome, warmCreamHealthIcons, warmCreamIcons, warmCreamMeta }
