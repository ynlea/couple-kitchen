import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { DEFAULT_THEME, THEME_OPTIONS, THEME_STORAGE_KEY, type ThemeName } from '../constants/theme'
import { getThemePack } from '../themes/registry'
import { syncCustomTabBarTheme } from '../utils/navigation'

function getInitialTheme (): ThemeName {
  try {
    const stored = Taro.getStorageSync(THEME_STORAGE_KEY) as ThemeName | undefined
    if (stored && THEME_OPTIONS.some(option => option.name === stored)) {
      return stored
    }
  } catch (error) {
    console.warn('Failed to read theme.', error)
  }
  return DEFAULT_THEME
}

export const useThemeStore = defineStore('theme', () => {
  const currentTheme = ref<ThemeName>(getInitialTheme())

  const currentThemeOption = computed(() => {
    return THEME_OPTIONS.find(option => option.name === currentTheme.value) ?? THEME_OPTIONS[0]
  })

  /** JS-readable chrome for switch / confirmColor / canvas. */
  const chrome = computed(() => getThemePack(currentTheme.value).chrome)

  function setTheme (theme: ThemeName) {
    const nextTheme = THEME_OPTIONS.some(option => option.name === theme) ? theme : DEFAULT_THEME
    currentTheme.value = nextTheme
    Taro.setStorageSync(THEME_STORAGE_KEY, nextTheme)
    // Native custom-tab-bar cannot use Vue resolveThemeIcon; refresh from storage.
    syncCustomTabBarTheme()
  }

  return {
    currentTheme,
    currentThemeOption,
    chrome,
    setTheme
  }
})
