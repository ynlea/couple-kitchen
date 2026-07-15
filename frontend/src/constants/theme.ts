import type { IconName } from './icons'
import type { ThemeName } from '../themes/types'
import { getThemePack, getRegisteredThemeNames } from '../themes/registry'

export type { ThemeName }

export interface ThemeOption {
  name: ThemeName
  label: string
  description: string
  className: string
  previewIcon: IconName
}

export const THEME_STORAGE_KEY = 'couple-meal-theme'
export const DEFAULT_THEME: ThemeName = 'sakura'

export const THEME_OPTIONS: ThemeOption[] = getRegisteredThemeNames().map((name) => {
  const { meta } = getThemePack(name)
  return {
    name: meta.name,
    label: meta.label,
    description: meta.description,
    className: meta.className,
    previewIcon: meta.previewIcon
  }
})
