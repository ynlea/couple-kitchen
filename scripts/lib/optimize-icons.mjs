import { existsSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { getSharp, maybePngquant, repoRoot } from './sharp.mjs'

const SOURCE_DIR = join(repoRoot, 'source', 'warm-cream', 'icons')
const RUNTIME_DIR = join(repoRoot, 'frontend', 'src', 'assets', 'theme', 'warm-cream', 'icons')

const HEALTH_FILES = new Set([
  'bbt-thermometer.png', 'cycle-complete-wreath.png', 'discharge-droplet.png',
  'flow-color-swatch.png', 'flow-level-droplet.png', 'logged-check-stamp.png',
  'mood-cream-face.png', 'more-record-box.png', 'note-journal.png',
  'pain-hot-bag.png', 'phase-fertile-bud.png', 'phase-ovulation-star.png',
  'phase-period-droplet.png', 'phase-predicted-droplet.png', 'record-status-clipboard.png',
  'settings-daily-bell.png', 'settings-period-bell.png', 'settings-smart-prediction.png',
  'settings-timezone-clock.png', 'sexual-activity-hearts.png', 'symptom-body.png',
  'today-cream-bookmark.png', 'trend-cycle-calendar.png', 'trend-pain-hot-bag.png',
  'trend-period-calendar.png', 'trend-recent-journal.png', 'unlogged-blank-note.png',
  'weight-scale.png',
])

const DECORATION_FILES = new Set([
  'cream-washi.png', 'journal-tape.png', 'cream-stamp.png', 'cream-petal.png',
  'cream-branch.png', 'cream-cluster.png', 'falling-leaves.png', 'cream-corner.png',
  'dish-card-leaf.png', 'cart-citrus-wreath.png', 'quantity-add-deco.png',
  'quantity-minus-deco.png', 'quantity-decoration.png', 'rating-heart.png',
  'photo-frame.png', 'cream-divider.png',
])

const UI_MAX = 128
const DECORATION_MAX = 256
const HEALTH_MAX = 256

function maxSizeFor(fileName) {
  if (HEALTH_FILES.has(fileName)) return ['health', HEALTH_MAX]
  if (DECORATION_FILES.has(fileName)) return ['decoration', DECORATION_MAX]
  return ['ui', UI_MAX]
}

export async function optimizeWarmCreamIcons() {
  const sharp = getSharp()

  if (!existsSync(SOURCE_DIR)) throw new Error(`Missing source masters: ${SOURCE_DIR}`)

  const sources = readdirSync(SOURCE_DIR).filter((f) => f.endsWith('.png')).sort()
  if (sources.length === 0) throw new Error(`No PNG masters in ${SOURCE_DIR}`)

  const results = []
  const byCategory = { ui: 0, decoration: 0, health: 0 }
  let totalBytes = 0

  for (const fileName of sources) {
    const [category, maxSize] = maxSizeFor(fileName)
    const sourcePath = join(SOURCE_DIR, fileName)
    const outputPath = join(RUNTIME_DIR, fileName)

    const { size } = await sharp(sourcePath)
      .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
      .png()
      .toFile(outputPath)

    const quantized = maybePngquant(outputPath)
    const finalSize = quantized ? size : (await sharp(outputPath).toBuffer()).length

    results.push({ file: fileName, category, bytes: finalSize, width: maxSize, height: maxSize, quantized })
    byCategory[category] = (byCategory[category] || 0) + 1
    totalBytes += finalSize
  }

  // Drop runtime files that no longer have a master
  const sourceNames = new Set(sources)
  for (const stale of readdirSync(RUNTIME_DIR, { withFileTypes: true })) {
    if (stale.isFile() && stale.name.endsWith('.png') && !sourceNames.has(stale.name)) {
      unlinkSync(join(RUNTIME_DIR, stale.name))
    }
  }

  const totalKiB = Math.round((totalBytes / 1024) * 10) / 10
  const summary = {
    sourceDir: 'source/warm-cream/icons',
    runtimeDir: 'frontend/src/assets/theme/warm-cream/icons',
    count: results.length,
    byCategory,
    totalBytes,
    totalKiB,
    files: results,
  }

  const reportPath = join(SOURCE_DIR, '..', 'runtime-optimize-report.json')
  writeFileSync(reportPath, JSON.stringify(summary, null, 2) + '\n', 'utf-8')

  console.log(`optimized ${results.length} warm-cream runtime icons → ${totalKiB} KiB (ui=${byCategory.ui}, deco=${byCategory.decoration}, health=${byCategory.health})`)
  console.log(`report: ${reportPath}`)
}
