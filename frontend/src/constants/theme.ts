export type ThemeName = 'default' | 'sakura' | 'kawaii'

export interface ThemeOption {
  name: ThemeName
  label: string
  description: string
  className: string
  preview: string
}

export const THEME_STORAGE_KEY = 'couple-meal-theme'

export const THEME_OPTIONS: ThemeOption[] = [
  {
    name: 'default',
    label: '默认主题',
    description: '暖橙奶油 · 温馨治愈',
    className: 'theme-default',
    preview: '🌙'
  },
  {
    name: 'sakura',
    label: '樱花物语',
    description: '粉色渐变 · 可爱粉嫩',
    className: 'theme-sakura',
    preview: '🌸'
  },
  {
    name: 'kawaii',
    label: '卡哇伊手帐',
    description: '少女粉 · 手绘涂鸦风',
    className: 'theme-kawaii',
    preview: '💗'
  }
]
