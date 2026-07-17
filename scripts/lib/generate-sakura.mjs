import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { getSharp, maybePngquant, repoRoot } from './sharp.mjs'

const SOURCE_DIR = join(repoRoot, 'source', 'new', 'icons')
const FRONTEND_OUT = join(repoRoot, 'frontend', 'src', 'assets', 'theme', 'sakura', 'icons')
const ADMIN_OUT = join(repoRoot, 'admin-web', 'src', 'assets', 'theme', 'sakura', 'icons')
const MANIFEST_PATH = join(SOURCE_DIR, 'sakura-icons.manifest.json')
const FRONTEND_MAP_PATH = join(repoRoot, 'frontend', 'src', 'constants', 'sakura-icons.ts')
const ADMIN_MAP_PATH = join(repoRoot, 'admin-web', 'src', 'sakura-icons.ts')

const DECORATION_KEYS = new Set([
  'washi-texture', 'journal-tape', 'stamp-sticker', 'dashed-border',
  'sakura-petal', 'sakura-branch', 'sakura-cluster', 'falling-petals',
  'sakura-corner', 'dish-card-flower', 'empty-bowl', 'cart-wreath',
  'quantity-add-deco', 'quantity-minus-deco', 'rating-flower', 'photo-frame',
  'page-divider-flower-line',
])

const SOURCE_TO_KEY = {
  '上一页': 'previous-page', '上传图片': 'upload-image', '下一页': 'next-page',
  '主题-太阳': 'theme-sun', '信息提示': 'info', '关闭': 'close',
  '分类管理': 'category-management', '刷新-重试': 'refresh-retry',
  '加按钮装饰': 'quantity-add-deco', '减按钮装饰': 'quantity-minus-deco',
  '勾选完成': 'check-done', '印章贴纸': 'stamp-sticker', '历史订单-文件': 'history-file',
  '发现': 'discover', '后厨': 'kitchen', '和纸纹理': 'washi-texture',
  '图片占位': 'image-placeholder', '备注-笔记': 'note', '安全验证': 'security-check',
  '家庭-家': 'home-family', '密码锁': 'password-lock', '密钥-改密': 'key-change-password',
  '工作台': 'dashboard', '帮助反馈': 'help-feedback', '归档管理': 'archive-management',
  '我的': 'profile', '手帐胶带': 'journal-tape', '手机预览': 'phone-preview',
  '拖拽排序': 'drag-sort', '搜索': 'search', '日历日期': 'calendar-date',
  '时间-时钟': 'time-clock', '星标推荐': 'star-recommendation', '显示密码': 'show-password',
  '樱花团簇': 'sakura-cluster', '樱花枝条': 'sakura-branch', '樱花花瓣': 'sakura-petal',
  '樱花角标': 'sakura-corner', '添加': 'add', '清单-剪贴板': 'clipboard-list',
  '热菜-汤碗': 'hot-dish-soup-bowl', '照片相框': 'photo-frame', '爱心-喜欢': 'heart-like',
  '用户-家庭成员': 'user-family', '礼物': 'gift', '空状态小碗': 'empty-bowl',
  '空状态盒子': 'empty-box', '编辑': 'edit', '菜单': 'menu',
  '菜品卡片小花': 'dish-card-flower', '菜品管理': 'dish-management', '虚线边框': 'dashed-border',
  '订单': 'orders', '设置': 'settings', '评分小花': 'rating-flower',
  '购物车': 'cart', '购物车花环': 'cart-wreath', '返回': 'back',
  '进入-右箭头': 'enter-arrow-right', '退出登录': 'logout', '隐藏密码': 'hide-password',
  '页面分割花线': 'page-divider-flower-line', '预览菜单': 'preview-menu',
  '飘落花瓣': 'falling-petals', '饮品-咖啡': 'drink-coffee',
  '百宝箱': 'toolbox', '用药计算器': 'medicine-calculator',
  '经期记录器': 'period-tracker', '其他': 'more-tools',
  'journal-timeline': 'journal-timeline', 'date-wish-list': 'date-wish-list',
  'weekly-journal': 'weekly-journal', 'memory-book-pdf': 'memory-book-pdf',
  'wish-completed': 'wish-completed', 'memory-book-download': 'memory-book-download',
  'wechat-reminder-bell': 'wechat-reminder-bell',
  'medicine-restock-reminder': 'medicine-restock-reminder',
  'web-login-scan': 'web-login-scan', 'email-bind': 'email-bind',
  'web-login-confirm': 'web-login-confirm', 'email-verification': 'email-verification',
  '流量刻度水滴': 'flow-level-droplet', '经血颜色色卡': 'flow-color-swatch',
  '痛经热水袋': 'pain-hot-bag', '备注手帐本': 'note-journal',
  '心情樱花脸': 'mood-sakura-face', '症状身体轮廓': 'symptom-body',
  '复古体重秤': 'weight-scale', '基础体温计': 'bbt-thermometer',
  '分泌物水滴': 'discharge-droplet', '同房双爱心': 'sexual-activity-hearts',
  '记录状态剪贴板': 'record-status-clipboard', '更多记录收纳盒': 'more-record-box',
  '月经期红色水滴': 'phase-period-droplet', '预测经期虚线水滴': 'phase-predicted-droplet',
  '排卵期花苞': 'phase-fertile-bud', '排卵日珍珠星光': 'phase-ovulation-star',
  '今天樱花书签': 'today-sakura-bookmark', '已记录勾选印章': 'logged-check-stamp',
  '未记录空白便签': 'unlogged-blank-note', '周期完成花环': 'cycle-complete-wreath',
  '平均周期循环日历': 'trend-cycle-calendar', '平均经期水滴日历': 'trend-period-calendar',
  '近30天手帐页': 'trend-recent-journal', '痛经趋势热水袋': 'trend-pain-hot-bag',
  '时区地球时钟': 'settings-timezone-clock', '智能预测星光日历': 'settings-smart-prediction',
  '经期提醒水滴铃铛': 'settings-period-bell', '每日记录笔记铃铛': 'settings-daily-bell',
}

const MINI_ICON_ALIASES = {
  'arrow-left': 'back', 'arrow-right': 'enter-arrow-right', cart: 'cart',
  check: 'check-done', clock: 'time-clock', close: 'close', compass: 'discover',
  edit: 'edit', file: 'history-file', heart: 'heart-like', info: 'info',
  kitchen: 'kitchen', logout: 'logout', menu: 'menu', note: 'note', plus: 'add',
  profile: 'profile', search: 'search', sun: 'theme-sun', toolbox: 'toolbox',
  'medicine-calculator': 'medicine-calculator', 'period-tracker': 'period-tracker',
  'more-tools': 'more-tools',
}

const ADMIN_ICON_ALIASES = {
  archive: 'archive-management', 'calendar-days': 'calendar-date',
  'chevron-left': 'previous-page', 'chevron-right': 'next-page',
  'circle-help': 'help-feedback', 'clipboard-list': 'clipboard-list',
  coffee: 'drink-coffee', compass: 'discover', eye: 'show-password',
  'eye-off': 'hide-password', gift: 'gift', 'grip-vertical': 'drag-sort',
  home: 'home-family', image: 'image-placeholder', 'key-round': 'key-change-password',
  'layout-dashboard': 'dashboard', 'list-tree': 'category-management',
  'lock-keyhole': 'password-lock', 'package-open': 'empty-box', pencil: 'edit',
  plus: 'add', 'refresh-ccw': 'refresh-retry', search: 'search',
  settings: 'settings', 'shield-check': 'security-check', 'shopping-cart': 'cart',
  smartphone: 'phone-preview', soup: 'hot-dish-soup-bowl', star: 'star-recommendation',
  upload: 'upload-image', user: 'user-family', x: 'close',
}

function getCategory(key) {
  if (DECORATION_KEYS.has(key)) return 'decoration'
  if (key.startsWith('admin-')) return 'admin'
  if (['menu', 'orders', 'discover', 'profile'].includes(key)) return 'navigation'
  if (['home-family', 'hot-dish-soup-bowl', 'drink-coffee', 'gift', 'star-recommendation'].includes(key)) return 'food'
  if (['image-placeholder', 'empty-box', 'empty-bowl', 'info', 'security-check', 'calendar-date', 'time-clock'].includes(key)) return 'state'
  return 'action'
}

function getMaxSize(category) {
  return category === 'decoration' ? 256 : 128
}

async function resizeImage(sourcePath, outputPath, maxSize) {
  const sharp = getSharp()
  const metadata = await sharp(sourcePath).metadata()
  const originalWidth = metadata.width
  const originalHeight = metadata.height

  mkdirSync(outputPath.replace(/\/[^/]+$/, ''), { recursive: true })

  const result = await sharp(sourcePath)
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .png()
    .toFile(outputPath)

  const quantized = maybePngquant(outputPath)

  const finalMeta = await sharp(outputPath).metadata()
  return {
    originalWidth, originalHeight,
    width: finalMeta.width, height: finalMeta.height,
    bytes: result.size,
    quantized,
  }
}

function writeTsMapping(path, exportName, aliasesName, aliases, assetPrefix) {
  const keys = Object.values(SOURCE_TO_KEY).sort()
  const lines = [
    '// Generated by scripts/ck.mjs (theme generate-sakura)',
    '// Do not edit manually.',
    '',
  ]

  const importNames = {}
  for (const key of keys) {
    const varName = 'icon' + key.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
    importNames[key] = varName
    lines.push(`import ${varName} from '${assetPrefix}/${key}.png'`)
  }

  lines.push('', 'export type SakuraIconKey =')
  keys.forEach((key, index) => lines.push(`${index === 0 ? '' : '  | '}'${key}'`))

  lines.push('', `export const ${exportName}: Record<SakuraIconKey, string> = {`)
  for (const key of keys) lines.push(`  '${key}': ${importNames[key]},`)
  lines.push('}')

  lines.push('', `export const ${aliasesName} = {`)
  for (const [alias, k] of Object.entries(aliases).sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  '${alias}': '${k}',`)
  }
  lines.push(`} as const satisfies Record<string, SakuraIconKey>`)
  lines.push('')

  writeFileSync(path, lines.join('\n'), 'utf-8')
}

function writeAdminTsMapping() {
  const keys = Object.values(SOURCE_TO_KEY).sort()
  const lines = [
    '// Generated by scripts/ck.mjs (theme generate-sakura)',
    '// Do not edit manually.',
    '',
  ]

  const importNames = {}
  for (const key of keys) {
    const varName = 'icon' + key.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
    importNames[key] = varName
    lines.push(`import ${varName} from './assets/theme/sakura/icons/${key}.png'`)
  }

  lines.push('', 'export type SakuraIconKey =')
  keys.forEach((key, index) => lines.push(`${index === 0 ? '' : '  | '}'${key}'`))

  lines.push('', 'export const SAKURA_ICONS: Record<SakuraIconKey, string> = {')
  for (const key of keys) lines.push(`  '${key}': ${importNames[key]},`)
  lines.push('}')

  lines.push('', 'export const SAKURA_ADMIN_ICON_ALIASES = {')
  for (const [alias, k] of Object.entries(ADMIN_ICON_ALIASES).sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  '${alias}': '${k}',`)
  }
  lines.push('} as const satisfies Record<string, SakuraIconKey>')
  lines.push('')

  writeFileSync(ADMIN_MAP_PATH, lines.join('\n'), 'utf-8')
}

function validateThemeIconCoverage(generatedKeys) {
  const themeIconsPath = join(repoRoot, 'frontend', 'src', 'themes', 'sakura', 'icons.ts')
  if (!existsSync(themeIconsPath)) {
    console.log('Skip theme icon coverage: themes/sakura/icons.ts not found')
    return
  }

  const text = readFileSync(themeIconsPath, 'utf-8')
  const re = /buildIconPath\('([^']+\.png)'\)/g
  const referenced = new Set()
  let match
  while ((match = re.exec(text)) !== null) {
    referenced.add(match[1].replace(/\.png$/, ''))
  }

  const missing = [...referenced].filter((k) => !generatedKeys.has(k)).sort()
  if (missing.length > 0) {
    throw new Error(`Theme pack references PNG keys missing from generated sakura assets: ${missing.join(', ')}`)
  }
  console.log(`Theme icon coverage OK: ${referenced.size} physical keys referenced by sakura pack`)
}

export async function generateSakuraAssets() {
  const sharp = getSharp()
  const sourcePaths = readdirSync(SOURCE_DIR)
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => join(SOURCE_DIR, f))

  const assets = []
  const errors = []
  for (const sp of sourcePaths) {
    const stem = sp.replace(/\.png$/, '').split(/[/\\]/).pop()
    if (!SOURCE_TO_KEY[stem]) {
      errors.push(`No semantic key configured for ${stem}.png`)
      continue
    }
    const key = SOURCE_TO_KEY[stem]
    const category = getCategory(key)
    assets.push({ sourcePath: sp, key, category, maxSize: getMaxSize(category) })
  }
  if (errors.length > 0) throw new Error(errors.join('\n'))

  const seenKeys = new Set()
  const manifest = []

  for (const asset of assets) {
    if (seenKeys.has(asset.key)) throw new Error(`Duplicate Sakura icon key: ${asset.key}`)
    seenKeys.add(asset.key)

    const outputName = `${asset.key}.png`
    const frontendMeta = await resizeImage(asset.sourcePath, join(FRONTEND_OUT, outputName), asset.maxSize)
    const adminMeta = await resizeImage(asset.sourcePath, join(ADMIN_OUT, outputName), asset.maxSize)

    if (frontendMeta.width !== adminMeta.width || frontendMeta.height !== adminMeta.height) {
      throw new Error(`Mismatched generated size for ${asset.key}`)
    }

    manifest.push({
      key: asset.key,
      source: asset.sourcePath.split(/[/\\]/).pop(),
      category: asset.category,
      output: outputName,
      originalWidth: frontendMeta.originalWidth,
      originalHeight: frontendMeta.originalHeight,
      width: frontendMeta.width,
      height: frontendMeta.height,
      maxSize: asset.maxSize,
    })
  }

  const expectedKeys = new Set(Object.values(SOURCE_TO_KEY))
  if (seenKeys.size !== expectedKeys.size) {
    const missing = [...expectedKeys].filter((k) => !seenKeys.has(k)).sort()
    const extra = [...seenKeys].filter((k) => !expectedKeys.has(k)).sort()
    throw new Error(`Asset key mismatch. Missing=${JSON.stringify(missing)}; extra=${JSON.stringify(extra)}`)
  }

  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf-8')
  writeTsMapping(FRONTEND_MAP_PATH, 'SAKURA_ICONS', 'SAKURA_MINI_ICON_ALIASES', MINI_ICON_ALIASES, '../assets/theme/sakura/icons')
  writeAdminTsMapping()
  validateThemeIconCoverage(seenKeys)

  console.log(`Generated ${manifest.length} Sakura assets`)
  console.log(`Manifest: ${MANIFEST_PATH}`)
  console.log(`Frontend assets: ${FRONTEND_OUT}`)
  console.log(`Admin assets: ${ADMIN_OUT}`)
}
