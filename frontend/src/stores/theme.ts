import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { THEME_OPTIONS, THEME_STORAGE_KEY, type ThemeName } from '../constants/theme'

function getInitialTheme (): ThemeName {
  try {
    const stored = Taro.getStorageSync(THEME_STORAGE_KEY) as ThemeName | undefined
    if (stored && THEME_OPTIONS.some(option => option.name === stored)) {
      return stored
    }
  } catch (error) {
    console.warn('Failed to read theme.', error)
  }
  return 'default'
}

export const useThemeStore = defineStore('theme', () => {
  const currentTheme = ref<ThemeName>(getInitialTheme())

  const currentThemeOption = computed(() => {
    return THEME_OPTIONS.find(option => option.name === currentTheme.value) ?? THEME_OPTIONS[0]
  })

  function setTheme (theme: ThemeName) {
    currentTheme.value = theme
    Taro.setStorageSync(THEME_STORAGE_KEY, theme)
  }

  return {
    currentTheme,
    currentThemeOption,
    setTheme
  }
})
