import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type UserConfigExport } from '@tarojs/cli'

import devConfig from './dev'
import prodConfig from './prod'

const LOCAL_API_BASE_URL = 'http://127.0.0.1:3000/api/v1'
const LOCAL_API_ALLOW_FLAG = 'TARO_APP_ALLOW_LOCAL_API_BASE_URL'
const MOCK_LOGIN_FLAG = 'TARO_APP_ENABLE_MOCK_LOGIN'
const ASSET_BASE_URL_FLAG = 'TARO_APP_ASSET_BASE_URL'
// Registered theme asset directories under src/assets/theme/<name>/icons.
// Whitelist files are copied per theme; add a theme name when its pack ships.
const THEME_ASSET_NAMES = ['sakura', 'warm-cream'] as const
type ThemeAssetName = typeof THEME_ASSET_NAMES[number]

const THEME_MAIN_ICON_FILES = [
  'add.png',
  'back.png',
  'calendar-date.png',
  'cart.png',
  'cart-wreath.png',
  'check-done.png',
  'close.png',
  'dish-card-flower.png',
  'discover.png',
  'drink-coffee.png',
  'edit.png',
  'enter-arrow-right.png',
  'falling-petals.png',
  'gift.png',
  'heart-like.png',
  'history-file.png',
  'home-family.png',
  'hot-dish-soup-bowl.png',
  'info.png',
  'key-change-password.png',
  'kitchen.png',
  'logout.png',
  'menu.png',
  'medicine-calculator.png',
  'more-tools.png',
  'note.png',
  'note-journal.png',
  'page-divider-flower-line.png',
  'password-lock.png',
  'period-tracker.png',
  'photo-frame.png',
  'profile.png',
  'quantity-add-deco.png',
  'quantity-decoration.png',
  'quantity-minus-deco.png',
  'rating-flower.png',
  // Shared decoration used by both journal and profile subpackages.
  'sakura-corner.png',
  'sakura-cluster.png',
  'search.png',
  'security-check.png',
  'sakura-petal.png',
  'stamp-sticker.png',
  'settings.png',
  'star-recommendation.png',
  'theme-sun.png',
  'time-clock.png',
  'user-family.png',
  'washi-texture.png',
  'web-login-scan.png',
  'weekly-journal.png',
  'orders.png'
] as const

const THEME_PROFILE_ICON_FILES = [
  'theme-sun.png',
  'wechat-reminder-bell.png',
  'medicine-restock-reminder.png',
  'email-bind.png',
  'web-login-confirm.png',
  'email-verification.png',
  'show-password.png',
  'hide-password.png',
  // Theme page decoration
  'sakura-branch.png'
] as const

const THEME_TOOLS_ICON_FILES = [
  'toolbox.png',
  'upload-image.png'
] as const

const THEME_JOURNAL_ICON_FILES = [
  'journal-timeline.png',
  'date-wish-list.png',
  'memory-book-pdf.png',
  'wish-completed.png',
  'memory-book-download.png',
  // Journal decoration / actions resolved via subpackage-local paths
  'journal-tape.png',
  'refresh-retry.png'
] as const

// Health-cycle icons only ship in the health subpackage to protect main-package size.
const THEME_HEALTH_ICON_FILES = [
  'bbt-thermometer.png',
  'cycle-complete-wreath.png',
  'discharge-droplet.png',
  'flow-color-swatch.png',
  'flow-level-droplet.png',
  'logged-check-stamp.png',
  'mood-sakura-face.png',
  'more-record-box.png',
  'note-journal.png',
  'pain-hot-bag.png',
  'phase-fertile-bud.png',
  'phase-ovulation-star.png',
  'phase-period-droplet.png',
  'phase-predicted-droplet.png',
  'record-status-clipboard.png',
  'settings-daily-bell.png',
  'settings-period-bell.png',
  'settings-smart-prediction.png',
  'settings-timezone-clock.png',
  'sexual-activity-hearts.png',
  'symptom-body.png',
  'today-sakura-bookmark.png',
  'trend-cycle-calendar.png',
  'trend-pain-hot-bag.png',
  'trend-period-calendar.png',
  'trend-recent-journal.png',
  'unlogged-blank-note.png',
  'weight-scale.png'
] as const

// Warm-cream keeps semantic icon names while using its own physical artwork names.
// All other assets deliberately retain their neutral filenames across theme packs.
const WARM_CREAM_FILE_VARIANTS: Record<string, string> = {
  'dish-card-flower.png': 'dish-card-leaf.png',
  'rating-flower.png': 'rating-heart.png',
  'cart-wreath.png': 'cart-citrus-wreath.png',
  'sakura-petal.png': 'cream-petal.png',
  'sakura-branch.png': 'cream-branch.png',
  'sakura-corner.png': 'cream-corner.png',
  'sakura-cluster.png': 'cream-cluster.png',
  'falling-petals.png': 'falling-leaves.png',
  'page-divider-flower-line.png': 'cream-divider.png',
  'washi-texture.png': 'cream-washi.png',
  'stamp-sticker.png': 'cream-stamp.png',
  'mood-sakura-face.png': 'mood-cream-face.png',
  'today-sakura-bookmark.png': 'today-cream-bookmark.png'
}

function themeAssetFileName (theme: ThemeAssetName, fileName: string) {
  return theme === 'warm-cream'
    ? WARM_CREAM_FILE_VARIANTS[fileName] ?? fileName
    : fileName
}

loadLocalEnvFiles()

function resolveApiBaseUrl () {
  const configured = process.env.TARO_APP_API_BASE_URL?.trim()
  const isProduction = process.env.NODE_ENV === 'production'

  if (!configured) {
    if (isProduction) {
      throw new Error('TARO_APP_API_BASE_URL is required for production mini-program builds.')
    }

    return LOCAL_API_BASE_URL
  }

  validateApiBaseUrl(configured, isProduction)
  return configured
}

function resolveEnableMockLogin () {
  const enabled = process.env[MOCK_LOGIN_FLAG] === 'true'
  const isProduction = process.env.NODE_ENV === 'production'
  const localDebugApi = isLocalDebugApiConfigured(isProduction)

  if (isProduction && enabled && !localDebugApi) {
    throw new Error(`${MOCK_LOGIN_FLAG} must not be true for production release mini-program builds.`)
  }

  return enabled
}

function resolveAssetBaseUrl () {
  const configured = process.env[ASSET_BASE_URL_FLAG]?.trim()
  if (!configured) return ''

  let parsed: URL
  try {
    parsed = new URL(configured)
  } catch {
    throw new Error(`${ASSET_BASE_URL_FLAG} must be a valid absolute URL.`)
  }

  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error(`${ASSET_BASE_URL_FLAG} must use HTTPS for production mini-program builds.`)
  }

  return configured.replace(/\/$/, '')
}

function isLocalDebugApiConfigured (isProduction: boolean) {
  const configured = process.env.TARO_APP_API_BASE_URL?.trim() || (isProduction ? '' : LOCAL_API_BASE_URL)
  if (!configured || process.env[LOCAL_API_ALLOW_FLAG] !== 'true') {
    return false
  }

  try {
    return isLocalApiHost(new URL(configured).hostname.toLowerCase())
  } catch {
    return false
  }
}

function validateApiBaseUrl (value: string, isProduction: boolean) {
  const allowLocalApi = process.env[LOCAL_API_ALLOW_FLAG] === 'true'
  let url: URL

  try {
    url = new URL(value)
  } catch {
    throw new Error('TARO_APP_API_BASE_URL must be a valid absolute URL.')
  }

  if (!url.pathname.replace(/\/$/, '').endsWith('/api/v1')) {
    throw new Error('TARO_APP_API_BASE_URL must include the /api/v1 prefix.')
  }

  const hostname = url.hostname.toLowerCase()
  const localApi = isLocalApiHost(hostname)

  if (hostname === 'api.example.com') {
    throw new Error('TARO_APP_API_BASE_URL must not use api.example.com.')
  }

  if (!isProduction) {
    return
  }

  if (allowLocalApi && localApi) {
    return
  }

  if (url.protocol !== 'https:') {
    throw new Error('Production TARO_APP_API_BASE_URL must use HTTPS.')
  }

  if (localApi) {
    throw new Error('Production TARO_APP_API_BASE_URL must not use placeholder, localhost, or LAN addresses.')
  }
}

function isLocalApiHost (hostname: string) {
  return hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    isPrivateIpv4(hostname)
}

function isPrivateIpv4 (hostname: string) {
  const parts = hostname.split('.').map(part => Number(part))

  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false
  }

  return parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
}

function loadLocalEnvFiles () {
  const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development'
  const envFiles = [
    `.env.${mode}.local`,
    `.env.${mode}`,
    '.env.local',
    '.env'
  ]

  for (const fileName of envFiles) {
    const filePath = resolve(process.cwd(), fileName)

    if (!existsSync(filePath)) {
      continue
    }

    const content = readFileSync(filePath, 'utf8')
    applyEnvContent(content)
  }
}

function applyEnvContent (content: string) {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()

    if (!line || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()

    if (!key || process.env[key] !== undefined) {
      continue
    }

    let value = line.slice(separatorIndex + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith('\'') && value.endsWith('\''))
    ) {
      value = value.slice(1, -1)
    }

    process.env[key] = value
  }
}

// https://taro-docs.jd.com/docs/next/config#defineconfig-辅助函数
export default defineConfig<'vite'>(async (merge) => {
  const baseConfig: UserConfigExport<'vite'> = {
    projectName: 'frontend',
    date: '2026-6-29',
    designWidth: 750,
    deviceRatio: {
      640: 2.34 / 2,
      750: 1,
      375: 2,
      828: 1.81 / 2
    },
    sourceRoot: 'src',
    outputRoot: 'dist',
    plugins: [
      "@tarojs/plugin-generator"
    ],
    defineConstants: {
      __API_BASE_URL__: JSON.stringify(resolveApiBaseUrl()),
      __ASSET_BASE_URL__: JSON.stringify(resolveAssetBaseUrl()),
      __ENABLE_MOCK_LOGIN__: JSON.stringify(resolveEnableMockLogin())
    },
    copy: {
      patterns: [
        ...THEME_ASSET_NAMES.flatMap((theme) =>
          THEME_MAIN_ICON_FILES.map((fileName) => {
            const themeFileName = themeAssetFileName(theme, fileName)
            return {
              from: `src/assets/theme/${theme}/icons/${themeFileName}`,
              to: `assets/theme/${theme}/icons/${themeFileName}`
            }
          })
        ),
        { from: 'src/custom-tab-bar/index.json', to: 'custom-tab-bar/index.json' },
        { from: 'src/custom-tab-bar/index.wxml', to: 'custom-tab-bar/index.wxml' },
        { from: 'src/custom-tab-bar/index.js', to: 'custom-tab-bar/index.js' },
        { from: 'src/custom-tab-bar/index.wxss', to: 'custom-tab-bar/index.wxss' },
        // Subpackage copies keep theme in the path so resolveThemeIcon / resolveHealthCycleIcon can switch.
        ...THEME_ASSET_NAMES.flatMap((theme) =>
          THEME_PROFILE_ICON_FILES.map((fileName) => {
            const themeFileName = themeAssetFileName(theme, fileName)
            return {
              from: `src/assets/theme/${theme}/icons/${themeFileName}`,
              to: `pages-profile/assets/theme/${theme}/icons/${themeFileName}`
            }
          })
        ),
        ...THEME_ASSET_NAMES.flatMap((theme) =>
          THEME_JOURNAL_ICON_FILES.map((fileName) => {
            const themeFileName = themeAssetFileName(theme, fileName)
            return {
              from: `src/assets/theme/${theme}/icons/${themeFileName}`,
              to: `pages-journal/assets/theme/${theme}/icons/${themeFileName}`
            }
          })
        ),
        ...THEME_ASSET_NAMES.flatMap((theme) =>
          THEME_TOOLS_ICON_FILES.map((fileName) => {
            const themeFileName = themeAssetFileName(theme, fileName)
            return {
              from: `src/assets/theme/${theme}/icons/${themeFileName}`,
              to: `pages-tools/assets/theme/${theme}/icons/${themeFileName}`
            }
          })
        ),
        ...THEME_ASSET_NAMES.flatMap((theme) =>
          THEME_HEALTH_ICON_FILES.map((fileName) => {
            const themeFileName = themeAssetFileName(theme, fileName)
            return {
              from: `src/assets/theme/${theme}/icons/${themeFileName}`,
              to: `pages-health/assets/theme/${theme}/icons/${themeFileName}`
            }
          })
        )
      ],
      options: {
      }
    },
    framework: 'vue3',
    compiler: 'vite',
    mini: {
      postcss: {
        pxtransform: {
          enable: true,
          config: {

          }
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]'
          }
        }
      },
    },
    h5: {
      publicPath: '/',
      staticDirectory: 'static',

      miniCssExtractPluginOption: {
        ignoreOrder: true,
        filename: 'css/[name].[hash].css',
        chunkFilename: 'css/[name].[chunkhash].css'
      },
      postcss: {
        autoprefixer: {
          enable: true,
          config: {}
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]'
          }
        }
      },
    },
    rn: {
      appName: 'taroDemo',
      postcss: {
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        }
      }
    }
  }


  if (process.env.NODE_ENV === 'development') {
    // 本地开发构建配置（不混淆压缩）
    return merge({}, baseConfig, devConfig)
  }
  // 生产构建配置（默认开启压缩混淆等）
  return merge({}, baseConfig, prodConfig)
})
