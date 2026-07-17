import { existsSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { getSharp, repoRoot } from './sharp.mjs'

const BOARD_DIR = join(repoRoot, 'source', 'new', 'health-cycle-boards')
const ICON_DIR = join(repoRoot, 'source', 'new', 'icons')
const MANIFEST_PATH = join(repoRoot, 'source', 'new', 'health-cycle-icons.manifest.json')
const BOARD_SIZE = 2048
const ICON_SIZE = 512

const BOARDS = [
  { filename: 'group-18-record-status.png', icons: ['流量刻度水滴', '经血颜色色卡', '痛经热水袋', '备注手帐本'] },
  { filename: 'group-19-more-record-a.png', icons: ['心情樱花脸', '症状身体轮廓', '复古体重秤', '基础体温计'] },
  { filename: 'group-20-more-record-b.png', icons: ['分泌物水滴', '同房双爱心', '记录状态剪贴板', '更多记录收纳盒'] },
  { filename: 'group-21-cycle-phases.png', icons: ['月经期红色水滴', '预测经期虚线水滴', '排卵期花苞', '排卵日珍珠星光'] },
  { filename: 'group-22-date-states.png', icons: ['今天樱花书签', '已记录勾选印章', '未记录空白便签', '周期完成花环'] },
  { filename: 'group-23-trend-summary.png', icons: ['平均周期循环日历', '平均经期水滴日历', '近30天手帐页', '痛经趋势热水袋'] },
  { filename: 'group-24-settings-reminders.png', icons: ['时区地球时钟', '智能预测星光日历', '经期提醒水滴铃铛', '每日记录笔记铃铛'] },
]

function isChromaGreen(r, g, b) {
  return g >= 150 && r <= 160 && b <= 160 && g >= Math.max(r, b) * 1.5
}

async function removeChromaKey(input, width, height) {
  const sharp = getSharp()
  const { data } = await sharp(input, { raw: { width, height, channels: 4 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]; const g = data[i + 1]; const b = data[i + 2]; const a = data[i + 3]
    if (isChromaGreen(r, g, b)) {
      data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 0
    } else if (a > 0 && g >= 180 && g > Math.max(r, b) + 35) {
      data[i + 1] = Math.max(r, b) + 15
    }
  }
  return { buffer: Buffer.from(data), width, height }
}

async function trimAndCenter(input, inWidth, inHeight) {
  const sharp = getSharp()
  const { data } = await sharp(input, { raw: { width: inWidth, height: inHeight, channels: 4 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // Find alpha bounding box
  let minX = inWidth, minY = inHeight, maxX = 0, maxY = 0
  for (let y = 0; y < inHeight; y++) {
    for (let x = 0; x < inWidth; x++) {
      const i = (y * inWidth + x) * 4
      if (data[i + 3] > 0) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }
  if (minX > maxX) throw new Error('No non-transparent pixels found')

  // Add 36px margin
  const margin = 36
  const left = Math.max(0, minX - margin)
  const top = Math.max(0, minY - margin)
  const right = Math.min(inWidth, maxX + margin)
  const bottom = Math.min(inHeight, maxY + margin)
  const cropW = right - left; const cropH = bottom - top

  // Extract crop from raw data
  const croppedData = Buffer.alloc(cropW * cropH * 4)
  for (let y = 0; y < cropH; y++) {
    const srcRow = (y + top) * inWidth + left
    const dstRow = y * cropW
    data.copy(croppedData, dstRow * 4, srcRow * 4, (srcRow + cropW) * 4)
  }

  // Thumbnail to 440px max
  const thumbBuffer = await sharp(croppedData, { raw: { width: cropW, height: cropH, channels: 4 } })
    .resize(440, 440, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const tw = thumbBuffer.info.width; const th = thumbBuffer.info.height

  // Center on 512x512 canvas
  const canvas = Buffer.alloc(ICON_SIZE * ICON_SIZE * 4, 0)
  const ox = Math.floor((ICON_SIZE - tw) / 2)
  const oy = Math.floor((ICON_SIZE - th) / 2)
  for (let y = 0; y < th; y++) {
    const srcRow = y * tw
    const dstRow = (y + oy) * ICON_SIZE + ox
    thumbBuffer.data.copy(canvas, dstRow * 4, srcRow * 4, (srcRow + tw) * 4)
  }

  return { buffer: canvas, width: ICON_SIZE, height: ICON_SIZE }
}

function countGreenResidue(data, w, h) {
  let count = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0 && isChromaGreen(data[i], data[i + 1], data[i + 2])) count++
  }
  return count
}

async function qaIcon(filePath) {
  const sharp = getSharp()
  const { data, info } = await sharp(filePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // Check corner transparency
  const corners = [
    0, 0, (info.width - 1), 0, 0, (info.height - 1), (info.width - 1), (info.height - 1),
  ]
  for (let j = 0; j < corners.length; j += 2) {
    const idx = (corners[j + 1] * info.width + corners[j]) * 4
    if (data[idx + 3] !== 0) throw new Error(`Transparent corner check failed: ${filePath}`)
  }

  let coverage = 0
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) coverage++
  }
  if (coverage === 0) throw new Error(`Empty icon: ${filePath}`)

  const residue = countGreenResidue(data, info.width, info.height)
  if (residue > 0) throw new Error(`Green residue in ${filePath}: ${residue}`)

  return { width: info.width, height: info.height, coverage, greenResidue: residue }
}

export async function processHealthCycleBoards() {
  const sharp = getSharp()
  const manifest = []

  for (const board of BOARDS) {
    const boardPath = join(BOARD_DIR, board.filename)
    if (!existsSync(boardPath)) throw new Error(`Board not found: ${boardPath}`)

    // Resize board to 2048x2048
    const boardBuffer = await sharp(boardPath).resize(BOARD_SIZE, BOARD_SIZE).png().toBuffer()
    await sharp(boardBuffer).toFile(boardPath)

    const qSize = BOARD_SIZE / 2
    const positions = [[0, 0], [qSize, 0], [0, qSize], [qSize, qSize]]

    for (let idx = 0; idx < board.icons.length; idx++) {
      const iconName = board.icons[idx]
      const [lx, ty] = positions[idx]

      // Crop quadrant
      const quadBuffer = await sharp(boardBuffer)
        .extract({ left: lx, top: ty, width: qSize, height: qSize })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      // Remove chroma key (first pass)
      const ck1 = await removeChromaKey(quadBuffer.data, qSize, qSize)
      // Trim and center
      const trimmed = await trimAndCenter(ck1.buffer, ck1.width, ck1.height)
      // Remove chroma key (second pass)
      const ck2 = await removeChromaKey(trimmed.buffer, trimmed.width, trimmed.height)

      const iconPath = join(ICON_DIR, `${iconName}.png`)
      await sharp(ck2.buffer, { raw: { width: ck2.width, height: ck2.height, channels: 4 } })
        .png()
        .toFile(iconPath)

      const qa = await qaIcon(iconPath)
      manifest.push({ board: board.filename, sourceQuadrant: [lx / qSize, ty / qSize], icon: `${iconName}.png`, ...qa })
    }
  }

  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf-8')
  console.log(`Normalized ${BOARDS.length} boards and extracted ${manifest.length} transparent icons`)
  console.log(`Manifest: ${MANIFEST_PATH}`)
}
