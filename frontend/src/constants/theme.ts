export type ThemeName = 'default' | 'sakura' | 'kawaii'

export interface ThemeOption {
  name: ThemeName
  label: string
  description: string
  className: string
  preview: string
}

export const THEME_STORAGE_KEY = 'couple-meal-theme'
export const DEFAULT_THEME: ThemeName = 'sakura'

export const THEME_OPTIONS: ThemeOption[] = [
  {
    name: 'sakura',
    label: '手绘樱花',
    description: '纸感底纹 · 樱花手绘图标',
    className: 'theme-sakura',
    preview: 'sakura'
  }
]
