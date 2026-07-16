import Taro from '@tarojs/taro'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  DEFAULT_THEME,
  THEME_OPTIONS,
  THEME_PREFERENCE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type ThemeName
} from '../constants/theme'
import type { ThemePackPreparationProgress } from '../themes/theme-pack-cache'
import { themePackCache } from '../themes/theme-pack-cache-taro'
import { getRegisteredThemeNames, getThemePack } from '../themes/registry'
import { createThemeSelectionGuard, resolveThemeStartupState } from '../themes/theme-selection-guard'
import { syncCustomTabBarTheme } from '../utils/navigation'

function isRegisteredTheme (value: unknown): value is ThemeName {
  return typeof value === 'string' && THEME_OPTIONS.some(option => option.name === value)
}

function readStoredTheme (key: string): ThemeName | undefined {
  try {
    const stored = Taro.getStorageSync(key)
    return isRegisteredTheme(stored) ? stored : undefined
  } catch (error) {
    console.warn(`Failed to read theme storage "${key}".`, error)
    return undefined
  }
}

function writeStoredTheme (key: string, theme: ThemeName) {
  try {
    Taro.setStorageSync(key, theme)
    return true
  } catch (error) {
    console.warn(`Failed to write theme storage "${key}".`, error)
    return false
  }
}

function canActivateTheme (theme: ThemeName) {
  const pack = getThemePack(theme)
  return pack.assetDelivery.kind === 'bundled' || themePackCache.isReady(pack)
}

function resolveInitialThemeState () {
  const legacyActive = readStoredTheme(THEME_STORAGE_KEY)
  const initial = resolveThemeStartupState({
    legacyActive,
    storedPreference: readStoredTheme(THEME_PREFERENCE_STORAGE_KEY),
    defaultTheme: DEFAULT_THEME,
    canActivate: canActivateTheme
  })

  // Migration: the old build could persist warm-cream before a local remote pack existed.
  // Keep that intent as preference, but expose only a ready active theme to native consumers.
  writeStoredTheme(THEME_PREFERENCE_STORAGE_KEY, initial.preference)
  writeStoredTheme(THEME_STORAGE_KEY, initial.active)
  return initial
}

export const useThemeStore = defineStore('theme', () => {
  const initial = resolveInitialThemeState()
  const currentTheme = ref<ThemeName>(initial.active)
  const preferredTheme = ref<ThemeName>(initial.preference)
  const preparingTheme = ref<ThemeName | null>(null)
  const preparationProgress = ref(0)
  const preparationError = ref('')
  const selectionGuard = createThemeSelectionGuard(initial.preference)
  let initialized = false

  const currentThemeOption = computed(() => {
    return THEME_OPTIONS.find(option => option.name === currentTheme.value) ?? THEME_OPTIONS[0]
  })

  /** JS-readable chrome for switch / confirmColor / canvas. */
  const chrome = computed(() => getThemePack(currentTheme.value).chrome)
  const isPreparingTheme = computed(() => preparingTheme.value !== null)

  function activateTheme (theme: ThemeName) {
    if (!writeStoredTheme(THEME_STORAGE_KEY, theme)) {
      throw new Error('主题状态保存失败，请稍后重试。')
    }
    currentTheme.value = theme
    themePackCache.touch(getThemePack(theme))
    themePackCache.prune(
      getRegisteredThemeNames().map(getThemePack),
      [theme, preferredTheme.value]
    )
    // Native custom-tab-bar cannot use Vue resolveThemeIcon; refresh from active storage.
    syncCustomTabBarTheme()
  }

  function updateProgress (progress: ThemePackPreparationProgress) {
    preparationProgress.value = progress.percent
  }

  async function prepareAndMaybeActivate (theme: ThemeName, generation: number) {
    const pack = getThemePack(theme)
    if (pack.assetDelivery.kind !== 'remote') {
      if (selectionGuard.isCurrent(theme, generation)) activateTheme(theme)
      return
    }

    preparingTheme.value = theme
    preparationProgress.value = 0
    preparationError.value = ''
    try {
      await themePackCache.prepare(pack, {
        assetBaseUrl: __ASSET_BASE_URL__,
        apiBaseUrl: __API_BASE_URL__,
        onProgress: updateProgress
      })
      if (selectionGuard.isCurrent(theme, generation)) {
        activateTheme(theme)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '主题资源准备失败，请稍后重试。'
      preparationError.value = message
      throw error
    } finally {
      if (preparingTheme.value === theme) preparingTheme.value = null
    }
  }

  async function setTheme (theme: ThemeName) {
    const nextTheme = isRegisteredTheme(theme) ? theme : DEFAULT_THEME
    const generation = selectionGuard.select(nextTheme)
    preferredTheme.value = nextTheme
    writeStoredTheme(THEME_PREFERENCE_STORAGE_KEY, nextTheme)
    preparationError.value = ''

    if (canActivateTheme(nextTheme)) {
      activateTheme(nextTheme)
      return
    }

    await prepareAndMaybeActivate(nextTheme, generation)
  }

  async function initializeTheme () {
    if (initialized) return
    initialized = true
    if (preferredTheme.value === currentTheme.value || canActivateTheme(preferredTheme.value)) {
      if (preferredTheme.value !== currentTheme.value) activateTheme(preferredTheme.value)
      return
    }

    const generation = selectionGuard.currentGeneration()
    try {
      await prepareAndMaybeActivate(preferredTheme.value, generation)
    } catch (error) {
      console.warn('Failed to restore preferred theme.', error)
    }
  }

  void initializeTheme()

  return {
    currentTheme,
    preferredTheme,
    currentThemeOption,
    chrome,
    isPreparingTheme,
    preparingTheme,
    preparationProgress,
    preparationError,
    initializeTheme,
    setTheme
  }
})
