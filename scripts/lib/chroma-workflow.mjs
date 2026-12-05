import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { getSharp, maybePngquant, repoRoot } from './sharp.mjs'

export const DEFAULT_BOARD_SIZE = 2048
export const DEFAULT_MASTER_SIZE = 512
export const DEFAULT_CONTENT_RATIO = 0.86

export const CATEGORY_RUNTIME_SIZES = {
  ui: 128,
  decoration: 256,
  health: 256,
  banner: 512,
  hero: 768,
}

/**
 * 抠图预设参数：
 * - illustration：默认档，面向樱花类手绘水彩图标/装饰；在轮廓外 4px 内做光学柔边融合，
 *   内部暖橄榄绿/鼠尾草绿叶片完全保留不被误伤。
 * - soft-deco：柔和装饰档，适合半透明水彩晕染、飘落花瓣等柔边装饰，适当放宽过渡带。
 * - photo：写实毛发档，适合真实宠物/人物绿幕抠图，带全域色相去绿反光。
 */
export const CHROMA_PRESETS = {
  illustration: {
    exteriorSeedRatio: 0.36,
    interiorHoleRatio: 0.24,
    interiorHoleMinGreen: 110,
    edgeBandPx: 4,
    despillRadiusPx: 2,
    tLow: 22,
    tHighOffset: 24,
    alphaFloor: 0.04,
    hueDespill: false,
  },
  'soft-deco': {
    exteriorSeedRatio: 0.32,
    interiorHoleRatio: 0.22,
    interiorHoleMinGreen: 105,
    edgeBandPx: 8,
    despillRadiusPx: 3,
    tLow: 18,
    tHighOffset: 22,
    alphaFloor: 0.03,
    hueDespill: false,
  },
  photo: {
    exteriorSeedRatio: 0.10,
    interiorHoleRatio: 0.45,
    interiorHoleMinGreen: 120,
    edgeBandPx: 9999,
    despillRadiusPx: 9999,
    tLow: 22,
    tHighOffset: 18,
    alphaFloor: 0.045,
    hueDespill: true,
  },
}

const DEFAULT_TEMPLATE_PATH = join(
  repoRoot,
  '.agents',
  'skills',
  'theme-chroma-workflow',
  'references',
  'theme-96-template.json',
)

const QUADRANT_LABELS = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function assertSafeFilename(value, label = 'filename') {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid ${label}: must be a non-empty string`)
  }
  const trimmed = value.trim()
  if (
    trimmed.includes('/') ||
    trimmed.includes('\\') ||
    trimmed === '.' ||
    trimmed === '..' ||
    basename(trimmed) !== trimmed
  ) {
    throw new Error(`Unsafe ${label} (path traversal blocked): ${trimmed}`)
  }
  return trimmed
}

function assertSafeThemeName(theme) {
  if (typeof theme !== 'string' || !/^[a-z0-9-]+$/.test(theme)) {
    throw new Error(`Invalid theme name "${theme}": use lowercase letters, digits, and hyphens only`)
  }
  return theme
}

function resolveMaybeRelative(baseDir, value, fallback) {
  const target = value || fallback
  return isAbsolute(target) ? target : resolve(baseDir, target)
}

function median(values) {
  if (!values.length) return 0
  const sorted = values.slice().sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function rgbToHue(r, g, b) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta < 1e-4) return -1
  let h
  if (max === r) h = ((g - b) / delta) % 6
  else if (max === g) h = (b - r) / delta + 2
  else h = (r - g) / delta + 4
  h *= 60
  return h < 0 ? h + 360 : h
}

function isChromaGreenPixel(r, g, b) {
  const maxRB = Math.max(r, b)
  return g >= 120 && g - maxRB >= 65 && g >= maxRB * 1.55
}

/**
 * 采样图像四周边框像素，自适应识别绿幕背景中位数色值（兼容 AI 生成轻微偏色或 JPEG 压缩噪点）。
 */
export function sampleBorderGreen(data, width, height) {
  const border = Math.max(4, Math.min(20, Math.floor(Math.min(width, height) * 0.03)))
  const rs = []
  const gs = []
  const bs = []

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < border || x >= width - border || y < border || y >= height - border) {
        const i = (y * width + x) * 4
        rs.push(data[i])
        gs.push(data[i + 1])
        bs.push(data[i + 2])
      }
    }
  }

  const bgR = median(rs)
  const bgG = median(gs)
  const bgB = median(bs)
  const bgExcess = bgG - Math.max(bgR, bgB)

  if (bgExcess < 120 || bgG < 160) {
    throw new Error(
      `Source border does not look like a chroma-key green screen: median RGB=(${bgR},${bgG},${bgB}), greenExcess=${bgExcess}`,
    )
  }

  return { bgR, bgG, bgB, bgExcess }
}

/**
 * 光学柔边绿幕抠图核心（RGBA raw buffer -> RGBA raw buffer）：
 * 1. 四边连通域扩散识别外部背景；
 * 2. 高纯度绿幕色段识别封闭镂空（如放大镜环、花环内孔），同时避开暖橄榄绿/鼠尾草绿叶片；
 * 3. 在距离背景 edgeBandPx 像素的过渡带内计算平滑 alpha 并做光学颜色解混，消除绿边与锯齿。
 */
export function matteChromaKeyRaw(rawRgba, width, height, presetName = 'illustration') {
  const preset = CHROMA_PRESETS[presetName]
  if (!preset) {
    throw new Error(`Unknown chroma preset "${presetName}". Valid: ${Object.keys(CHROMA_PRESETS).join(', ')}`)
  }

  const { bgR, bgG, bgB, bgExcess } = sampleBorderGreen(rawRgba, width, height)
  const totalPx = width * height
  const excessMap = new Float32Array(totalPx)

  for (let p = 0; p < totalPx; p++) {
    const i = p * 4
    excessMap[p] = rawRgba[i + 1] - Math.max(rawRgba[i], rawRgba[i + 2])
  }

  // 1. 识别确定背景像素：外部连通域 + 封闭高纯绿镂空孔洞（含花瓣/枝叶间狭窄夹缝）
  const exteriorThreshold = Math.max(preset.tLow, bgExcess * preset.exteriorSeedRatio)
  const interiorHoleThreshold = Math.max(52, bgExcess * preset.interiorHoleRatio)

  const bgRegion = new Uint8Array(totalPx)
  const queue = new Int32Array(totalPx)
  let qHead = 0
  let qTail = 0

  const enqueueExterior = (p) => {
    if (!bgRegion[p] && excessMap[p] >= exteriorThreshold) {
      bgRegion[p] = 1
      queue[qTail++] = p
    }
  }

  for (let x = 0; x < width; x++) {
    enqueueExterior(x)
    enqueueExterior((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    enqueueExterior(y * width)
    enqueueExterior(y * width + (width - 1))
  }

  while (qHead < qTail) {
    const p = queue[qHead++]
    const x = p % width
    const y = (p - x) / width
    if (x > 0) enqueueExterior(p - 1)
    if (x + 1 < width) enqueueExterior(p + 1)
    if (y > 0) enqueueExterior(p - width)
    if (y + 1 < height) enqueueExterior(p + width)
  }

  // 封闭绿幕镂空与狭窄夹缝（要求较高绿色纯度，避免误删内部暖橄榄绿/鼠尾草绿叶片）
  for (let p = 0; p < totalPx; p++) {
    if (bgRegion[p]) continue
    const ex = excessMap[p]
    if (ex < interiorHoleThreshold) continue
    const i = p * 4
    const r = rawRgba[i]
    const g = rawRgba[i + 1]
    const b = rawRgba[i + 2]
    if (g < preset.interiorHoleMinGreen) continue
    const hue = rgbToHue(r, g, b)
    if (hue >= 78 && hue <= 152) {
      bgRegion[p] = 1
    }
  }

  // 2. 计算每个像素到背景/镂空种子的曼哈顿距离，用于约束半透明羽化带与边缘去绿范围
  const maxTrackDist = Math.min(120, Math.max(preset.edgeBandPx, preset.despillRadiusPx) + 2)
  const distBg = new Uint16Array(totalPx)
  distBg.fill(65535)
  qHead = 0
  qTail = 0

  for (let p = 0; p < totalPx; p++) {
    if (bgRegion[p] && excessMap[p] >= interiorHoleThreshold) {
      distBg[p] = 0
      queue[qTail++] = p
    }
  }

  while (qHead < qTail) {
    const p = queue[qHead++]
    const d = distBg[p]
    if (d >= maxTrackDist) continue
    const nd = d + 1
    const x = p % width
    const y = (p - x) / width
    if (x > 0 && distBg[p - 1] > nd) {
      distBg[p - 1] = nd
      queue[qTail++] = p - 1
    }
    if (x + 1 < width && distBg[p + 1] > nd) {
      distBg[p + 1] = nd
      queue[qTail++] = p + 1
    }
    if (y > 0 && distBg[p - width] > nd) {
      distBg[p - width] = nd
      queue[qTail++] = p - width
    }
    if (y + 1 < height && distBg[p + width] > nd) {
      distBg[p + width] = nd
      queue[qTail++] = p + width
    }
  }

  // 3. 逐像素光学解混 + 距离约束去绿边
  const out = Buffer.alloc(totalPx * 4)
  const tLow = preset.tLow
  const tHigh = Math.max(bgExcess - preset.tHighOffset, tLow + 40)

  for (let p = 0; p < totalPx; p++) {
    const i = p * 4
    const r = rawRgba[i]
    const g = rawRgba[i + 1]
    const b = rawRgba[i + 2]
    const ex = excessMap[p]
    const d = distBg[p]

    let alpha = 1.0
    const inFeatherZone = bgRegion[p] === 1 || d <= preset.edgeBandPx
    if (inFeatherZone && ex > tLow) {
      if (ex >= tHigh) {
        alpha = 0.0
      } else {
        alpha = 1.0 - (ex - tLow) / (tHigh - tLow)
        if (alpha < preset.alphaFloor) alpha = 0.0
      }
    }

    if (alpha <= 0) {
      out[i] = 0
      out[i + 1] = 0
      out[i + 2] = 0
      out[i + 3] = 0
      continue
    }

    let fr = r
    let fg = g
    let fb = b

    if (alpha < 1.0) {
      // 光学解混：C = alpha * F + (1 - alpha) * B => F = (C - (1 - alpha) * B) / alpha
      const invA = 1.0 / alpha
      const bgW = 1.0 - alpha
      fr = Math.max(0, Math.min(255, (r - bgW * bgR) * invA))
      fg = Math.max(0, Math.min(255, (g - bgW * bgG) * invA))
      fb = Math.max(0, Math.min(255, (b - bgW * bgB) * invA))

      // 柔边严格压制绿晕，防止深色描边或浅色边缘残留浅绿
      const maxRB = Math.max(fr, fb)
      if (fg > maxRB) fg = maxRB
    } else if (d <= preset.despillRadiusPx || preset.hueDespill) {
      if (preset.hueDespill) {
        ;[fr, fg, fb] = applyPhotoDespill(fr, fg, fb)
      } else {
        // 插画模式仅在紧贴背景的 1~2px 轮廓外沿压制荧光绿反光，不触碰轮廓内部的暖橄榄叶片
        const maxRB = Math.max(fr, fb)
        if (fg > maxRB) {
          const spill = fg - maxRB
          fg = maxRB
          if (maxRB > 140) {
            const lift = spill * 0.22
            fr = Math.min(255, fr + lift)
            fg = Math.min(255, fg + lift)
            fb = Math.min(255, fb + lift)
          }
        }
      }
    }

    out[i] = Math.round(fr)
    out[i + 1] = Math.round(fg)
    out[i + 2] = Math.round(fb)
    out[i + 3] = Math.round(alpha * 255)
  }

  return {
    data: out,
    width,
    height,
    background: { r: bgR, g: bgG, b: bgB, excess: bgExcess },
  }
}

function applyPhotoDespill(r, g, b) {
  const hue = rgbToHue(r, g, b)
  if (hue < 0) return [r, g, b]
  let strength = 0
  if (hue >= 39 && hue <= 190) {
    if (hue < 48) strength = (hue - 39) / 9
    else if (hue <= 170) strength = 1.0
    else strength = 1.0 - (hue - 170) / 20
  }
  const maxRB = Math.max(r, b)
  const minRB = Math.min(r, b)
  const targetG = Math.max(minRB, 0.48 * r + 0.52 * b)
  let nr = r
  let ng = g
  let nb = b
  if (strength > 0 && ng > targetG) {
    const excess = (ng - targetG) * strength
    ng -= excess
    const neutrality = Math.max(0, 1.0 - (maxRB - minRB) / 80)
    const lumaComp = excess * 0.35
    nr = Math.min(255, nr + lumaComp * (0.65 + 0.35 * neutrality))
    ng = Math.min(255, ng + lumaComp * (0.35 * neutrality))
    nb = Math.min(255, nb + lumaComp * (0.2 + 0.8 * neutrality))
  }
  if (ng > Math.max(nr, nb)) ng = Math.max(nr, nb)
  return [nr, ng, nb]
}

/**
 * 清理主体四周的微小孤立噪点（如绿幕压缩残留 1~3px 尘点），避免撑大裁剪包围盒。
 */
function findAlphaBBox(data, width, height, alphaThreshold = 8) {
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  let nonEmpty = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3]
      if (a > alphaThreshold) {
        nonEmpty++
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (nonEmpty === 0 || maxX < minX || maxY < minY) {
    return null
  }

  const touchedBoundary =
    minX <= 1 || minY <= 1 || maxX >= width - 2 || maxY >= height - 2

  return {
    minX,
    minY,
    maxX,
    maxY,
    bboxWidth: maxX - minX + 1,
    bboxHeight: maxY - minY + 1,
    nonEmpty,
    touchedBoundary,
  }
}

/**
 * 裁剪并整理母版尺寸：
 * - fit === 'square'：等比缩放到 masterSize * contentRatio 内并居中于 masterSize x masterSize 画布；
 * - fit === 'trim'：保留原始宽高比，仅裁去多余透明边并保留安全留白（适合横条分割线、胶带、异形挂件）。
 */
async function frameMasterImage(rawRgba, width, height, options = {}) {
  const sharp = getSharp()
  const fit = options.fit || 'square'
  const masterSize = options.masterSize || DEFAULT_MASTER_SIZE
  const contentRatio = options.contentRatio || DEFAULT_CONTENT_RATIO

  const bbox = findAlphaBBox(rawRgba, width, height)
  if (!bbox) {
    throw new Error('No non-transparent content found after chroma-key extraction')
  }

  const pad = Math.max(4, Math.round(Math.max(bbox.bboxWidth, bbox.bboxHeight) * 0.035))
  const left = Math.max(0, bbox.minX - pad)
  const top = Math.max(0, bbox.minY - pad)
  const right = Math.min(width - 1, bbox.maxX + pad)
  const bottom = Math.min(height - 1, bbox.maxY + pad)
  const cropW = right - left + 1
  const cropH = bottom - top + 1

  const cropped = await sharp(rawRgba, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: cropW, height: cropH })
    .png()
    .toBuffer()

  if (fit === 'trim') {
    // 异形/条状美化素材：保留自然比例，最长边不超过 masterSize（未指定时不强行放大）
    const resized = await sharp(cropped)
      .resize({
        width: masterSize,
        height: masterSize,
        fit: 'inside',
        withoutEnlargement: true,
        kernel: 'lanczos3',
      })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })

    // 四周补 4px 全透明安全边，确保四角透明校验通过且贴边渲染不被裁切
    const safePad = 4
    const finalW = resized.info.width + safePad * 2
    const finalH = resized.info.height + safePad * 2
    const canvas = await sharp({
      create: {
        width: finalW,
        height: finalH,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        {
          input: resized.data,
          raw: { width: resized.info.width, height: resized.info.height, channels: 4 },
          left: safePad,
          top: safePad,
        },
      ])
      .png({ compressionLevel: 9 })
      .toBuffer()

    return {
      buffer: canvas,
      width: finalW,
      height: finalH,
      touchedBoundary: bbox.touchedBoundary,
    }
  }

  // 标准方形母版：统一视觉占比并居中
  const maxInner = Math.max(1, Math.round(masterSize * contentRatio))
  const thumb = await sharp(cropped)
    .resize({
      width: maxInner,
      height: maxInner,
      fit: 'inside',
      kernel: 'lanczos3',
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const offsetX = Math.floor((masterSize - thumb.info.width) / 2)
  const offsetY = Math.floor((masterSize - thumb.info.height) / 2)

  const canvas = await sharp({
    create: {
      width: masterSize,
      height: masterSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: thumb.data,
        raw: { width: thumb.info.width, height: thumb.info.height, channels: 4 },
        left: offsetX,
        top: offsetY,
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer()

  return {
    buffer: canvas,
    width: masterSize,
    height: masterSize,
    touchedBoundary: bbox.touchedBoundary,
  }
}

/**
 * 对输出透明 PNG 执行像素级验收：四角全透明、非空覆盖率、0 荧光绿残留。
 */
export async function validateCutoutPng(pngInput, label) {
  const sharp = getSharp()
  const { data, info } = await sharp(pngInput)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height } = info
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ]
  for (const [cx, cy] of corners) {
    const a = data[(cy * width + cx) * 4 + 3]
    if (a !== 0) {
      throw new Error(`Transparent corner check failed (${cx},${cy} alpha=${a}): ${label}`)
    }
  }

  let coverage = 0
  let semiTransparent = 0
  let greenResidue = 0

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a === 0) continue
    coverage++
    if (a < 250) semiTransparent++
    if (a >= 32 && isChromaGreenPixel(data[i], data[i + 1], data[i + 2])) {
      greenResidue++
    }
  }

  if (coverage === 0) {
    throw new Error(`Empty cutout image: ${label}`)
  }
  if (greenResidue > 0) {
    throw new Error(`Chroma green residue detected in ${label}: ${greenResidue} px`)
  }

  const coverageRatio = Number((coverage / (width * height)).toFixed(4))
  return {
    width,
    height,
    coverage,
    coverageRatio,
    semiTransparent,
    greenResidue,
  }
}

/**
 * 为一组抠好的图标生成“棋盘格 / 深色炭灰 / 暖白纸面”三底色可视化验收拼图。
 */
export async function renderThreeBgPreview(items, outputPath) {
  if (!items.length) return null
  const sharp = getSharp()
  const tileSize = 220
  const pad = 16
  const rowH = tileSize + pad * 2
  const colW = tileSize + pad * 2
  const width = colW * 3
  const height = rowH * items.length

  const bgBuf = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      if (x < colW) {
        // 左列：棋盘格透明底
        const v = ((x >> 4) + (y >> 4)) % 2 === 0 ? 236 : 204
        bgBuf[i] = v
        bgBuf[i + 1] = v
        bgBuf[i + 2] = v
        bgBuf[i + 3] = 255
      } else if (x < colW * 2) {
        // 中列：深色底（检查白边、浅绿边和毛刺）
        bgBuf[i] = 28
        bgBuf[i + 1] = 30
        bgBuf[i + 2] = 36
        bgBuf[i + 3] = 255
      } else {
        // 右列：暖白手帐底（模拟小程序真实页面底色）
        bgBuf[i] = 255
        bgBuf[i + 1] = 248
        bgBuf[i + 2] = 242
        bgBuf[i + 3] = 255
      }
    }
  }

  const composites = []
  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx]
    const thumb = await sharp(item.masterPath)
      .resize({ width: tileSize, height: tileSize, fit: 'inside', kernel: 'lanczos3' })
      .png()
      .toBuffer({ resolveWithObject: true })

    const top = idx * rowH + pad + Math.floor((tileSize - thumb.info.height) / 2)
    for (let col = 0; col < 3; col++) {
      const left = col * colW + pad + Math.floor((tileSize - thumb.info.width) / 2)
      composites.push({ input: thumb.data, left, top })
    }
  }

  mkdirSync(dirname(outputPath), { recursive: true })
  await sharp(bgBuf, { raw: { width, height, channels: 4 } })
    .composite(composites)
    .png({ compressionLevel: 8 })
    .toFile(outputPath)

  return outputPath
}

/**
 * 统一解析清单，同时兼容：
 * 1. 新版 theme-assets.manifest.json（支持 boards 2x2 图板 + singles 单张异形美化素材 + 分类/预设/自定义尺寸）
 * 2. 旧版 icon-groups.json（{ boards: [{ file, icons: [4 strings] }] }）
 */
export function loadChromaManifest(manifestPath) {
  const raw = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid manifest JSON: ${manifestPath}`)
  }

  const defaults = {
    preset: raw.defaults?.preset || 'illustration',
    boardSize: raw.defaults?.boardSize || DEFAULT_BOARD_SIZE,
    masterSize: raw.defaults?.masterSize || DEFAULT_MASTER_SIZE,
    contentRatio: raw.defaults?.contentRatio || DEFAULT_CONTENT_RATIO,
  }

  const entries = []
  const seenOutputs = new Set()

  const normalizeIconSpec = (spec, defaultCategory, defaultFit, defaultRuntimeMax, defaultMasterSize) => {
    const obj = typeof spec === 'string' ? { output: spec } : spec
    if (!obj || typeof obj !== 'object') {
      throw new Error('Each icon entry must be a filename string or an object with output')
    }
    const output = assertSafeFilename(obj.output || obj.file || obj.name, 'output filename')
    if (extname(output).toLowerCase() !== '.png') {
      throw new Error(`Output filename must end with .png: ${output}`)
    }
    if (seenOutputs.has(output)) {
      throw new Error(`Duplicate output filename in manifest: ${output}`)
    }
    seenOutputs.add(output)

    const category = obj.category || defaultCategory || 'ui'
    const fit = obj.fit || defaultFit || 'square'
    const runtimeMaxSize =
      obj.runtimeMaxSize ||
      defaultRuntimeMax ||
      CATEGORY_RUNTIME_SIZES[category] ||
      CATEGORY_RUNTIME_SIZES.ui

    return {
      output,
      category,
      fit,
      preset: obj.preset || null,
      masterSize: obj.masterSize || defaultMasterSize || defaults.masterSize,
      contentRatio: obj.contentRatio || defaults.contentRatio,
      runtimeMaxSize,
      note: obj.note || '',
    }
  }

  // 2x2 图板条目
  const rawBoards = Array.isArray(raw.boards) ? raw.boards : []
  for (const board of rawBoards) {
    const file = assertSafeFilename(board.file, 'board filename')
    const icons = board.icons
    if (!Array.isArray(icons) || icons.length !== 4) {
      throw new Error(`2x2 board "${file}" must define exactly 4 icons`)
    }
    entries.push({
      id: board.id || file.replace(/\.[^.]+$/, ''),
      mode: 'grid2x2',
      file,
      preset: board.preset || defaults.preset,
      boardSize: board.boardSize || defaults.boardSize,
      items: icons.map((item) =>
        normalizeIconSpec(
          item,
          board.category || 'ui',
          board.fit || 'square',
          board.runtimeMaxSize,
          board.masterSize || defaults.masterSize,
        ),
      ),
    })
  }

  // 单张美化素材条目（如横条分割线、和纸胶带、角标、插画挂件等）
  const rawSingles = Array.isArray(raw.singles) ? raw.singles : []
  for (const single of rawSingles) {
    const file = assertSafeFilename(single.file, 'single asset filename')
    const output = single.output || `${file.replace(/\.[^.]+$/, '')}.png`
    const item = normalizeIconSpec(
      { ...single, output },
      single.category || 'decoration',
      single.fit || 'trim',
      single.runtimeMaxSize,
      single.masterSize || 1024,
    )
    entries.push({
      id: single.id || file.replace(/\.[^.]+$/, ''),
      mode: 'single',
      file,
      preset: single.preset || defaults.preset,
      items: [item],
    })
  }

  if (entries.length === 0) {
    throw new Error(`Manifest has no boards or singles: ${manifestPath}`)
  }

  return {
    theme: raw.theme || '',
    version: raw.version || '1.0.0',
    defaults,
    entries,
  }
}

/**
 * 从前端主题映射文件提取实际引用的所有物理 PNG 文件名，用于完整度校验。
 */
export function verifyThemeCodeCoverage(theme, producedFileNames) {
  assertSafeThemeName(theme)
  const themeDir = join(repoRoot, 'frontend', 'src', 'themes', theme)
  const filesToCheck = ['icons.ts', 'health-icons.ts'].map((name) => join(themeDir, name))
  const existing = filesToCheck.filter((p) => existsSync(p))
  if (existing.length === 0) {
    return {
      checked: false,
      reason: `frontend/src/themes/${theme}/ not created yet (skipped code coverage check)`,
    }
  }

  const referenced = new Set()
  const re = /buildIconPath\(\s*['"]([^'"]+\.png)['"]\s*\)/g
  for (const filePath of existing) {
    const text = readFileSync(filePath, 'utf8')
    let match
    while ((match = re.exec(text)) !== null) {
      referenced.add(match[1])
    }
  }

  const available = new Set(producedFileNames)
  const missing = [...referenced].filter((name) => !available.has(name)).sort()
  if (missing.length > 0) {
    throw new Error(
      `Theme "${theme}" code references ${missing.length} missing PNG(s): ${missing.join(', ')}`,
    )
  }

  return {
    checked: true,
    referencedCount: referenced.size,
    missing: [],
  }
}

/**
 * 为新主题初始化标准工作目录与 24 组（96 张）清单模板。
 */
export function initThemeChromaWorkspace(options = {}) {
  const theme = assertSafeThemeName(options.theme)
  const prefix = (options.prefix || theme).replace(/[^a-z0-9-]/g, '-')
  const workDir = resolveMaybeRelative(repoRoot, options.workDir, join('source', theme))
  const templatePath = resolveMaybeRelative(repoRoot, options.template, DEFAULT_TEMPLATE_PATH)

  if (!existsSync(templatePath)) {
    throw new Error(`Theme 96-asset template not found: ${templatePath}`)
  }

  const manifestPath = join(workDir, 'theme-assets.manifest.json')
  if (existsSync(manifestPath) && !options.overwrite) {
    throw new Error(`Manifest already exists: ${manifestPath} (pass --overwrite to replace)`)
  }

  const subdirs = [
    'boards-generated',
    'boards-normalized',
    'singles-generated',
    'icons',
    'previews',
  ]
  for (const sub of subdirs) {
    mkdirSync(join(workDir, sub), { recursive: true })
  }

  const templateText = readFileSync(templatePath, 'utf8')
    .replaceAll('{{theme}}', theme)
    .replaceAll('{{prefix}}', prefix)

  const parsed = JSON.parse(templateText)
  writeFileSync(manifestPath, JSON.stringify(parsed, null, 2) + '\n', 'utf8')

  const totalBoardIcons = (parsed.boards || []).reduce((sum, b) => sum + b.icons.length, 0)
  return {
    theme,
    prefix,
    workDir,
    manifestPath,
    boardCount: (parsed.boards || []).length,
    iconCount: totalBoardIcons,
    singleCount: (parsed.singles || []).length,
  }
}

/**
 * 执行完整绿幕批量抠图流水线：
 * 标准化图板 -> 光学软边抠图 -> 像素 QA -> 生成三底色验收图 -> 可选运行时分级缩放 + pngquant 压缩 -> 可选主题映射覆盖检查。
 */
export async function runChromaWorkflow(options = {}) {
  const sharp = getSharp()
  const theme = options.theme ? assertSafeThemeName(options.theme) : ''
  const workDir = resolveMaybeRelative(
    repoRoot,
    options.workDir,
    theme ? join('source', theme) : '.',
  )

  const defaultManifest = existsSync(join(workDir, 'theme-assets.manifest.json'))
    ? join(workDir, 'theme-assets.manifest.json')
    : join(workDir, 'icon-groups.json')
  const manifestPath = resolveMaybeRelative(workDir, options.manifest, defaultManifest)
  if (!existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`)
  }

  const manifest = loadChromaManifest(manifestPath)
  const resolvedTheme = theme || manifest.theme || basename(workDir)

  const boardsDir = resolveMaybeRelative(workDir, options.boardsDir, 'boards-generated')
  const normalizedDir = resolveMaybeRelative(workDir, options.normalizedDir, 'boards-normalized')
  const singlesDir = resolveMaybeRelative(workDir, options.singlesDir, 'singles-generated')
  const mastersDir = resolveMaybeRelative(workDir, options.iconsDir, 'icons')
  const previewsDir = resolveMaybeRelative(workDir, options.previewsDir, 'previews')
  const qaOut = resolveMaybeRelative(workDir, options.qaOut, 'qa-report.json')

  const shouldOptimizeRuntime = Boolean(options.runtime || options.runtimeDir)
  const runtimeDir = shouldOptimizeRuntime
    ? resolveMaybeRelative(
        repoRoot,
        options.runtimeDir,
        join('frontend', 'src', 'assets', 'theme', resolvedTheme, 'icons'),
      )
    : null

  const onlyFilter = Array.isArray(options.only)
    ? options.only.flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean)
    : typeof options.only === 'string' && options.only.trim()
      ? options.only.split(',').map((v) => v.trim()).filter(Boolean)
      : []

  const selectedEntries = onlyFilter.length
    ? manifest.entries.filter((entry) =>
        onlyFilter.some((token) => entry.id === token || entry.file === token || entry.id.includes(token)),
      )
    : manifest.entries

  if (selectedEntries.length === 0) {
    throw new Error(`No manifest entries matched --only=${onlyFilter.join(',')}`)
  }

  // 检查全部待处理源文件是否存在，避免跑一半才发现缺图
  const missingSources = []
  for (const entry of selectedEntries) {
    const srcDir = entry.mode === 'single' ? singlesDir : boardsDir
    const srcPath = join(srcDir, entry.file)
    if (!existsSync(srcPath)) {
      missingSources.push(srcPath)
    }
  }
  if (missingSources.length > 0) {
    throw new Error(`Missing source green-screen file(s):\n${missingSources.join('\n')}`)
  }

  // 检查是否会意外覆盖已有母版
  if (!options.overwrite) {
    const existingMasters = []
    for (const entry of selectedEntries) {
      for (const item of entry.items) {
        const outPath = join(mastersDir, item.output)
        if (existsSync(outPath)) existingMasters.push(item.output)
      }
    }
    if (existingMasters.length > 0) {
      throw new Error(
        `Master outputs already exist (${existingMasters.slice(0, 5).join(', ')}...); pass --overwrite to replace`,
      )
    }
  }

  mkdirSync(normalizedDir, { recursive: true })
  mkdirSync(mastersDir, { recursive: true })
  if (!options.skipPreviews) mkdirSync(previewsDir, { recursive: true })
  if (runtimeDir) mkdirSync(runtimeDir, { recursive: true })
  mkdirSync(dirname(qaOut), { recursive: true })

  const qaItems = []
  const warnings = []
  const previewFiles = []
  const runtimeFiles = []
  let runtimeTotalBytes = 0
  const runtimeByCategory = {}

  for (const entry of selectedEntries) {
    const srcDir = entry.mode === 'single' ? singlesDir : boardsDir
    const srcPath = join(srcDir, entry.file)
    const entryPreviewItems = []

    if (entry.mode === 'grid2x2') {
      const boardSize = entry.boardSize
      if (boardSize <= 0 || boardSize % 2 !== 0) {
        throw new Error(`Board size must be a positive even integer: ${boardSize}`)
      }

      const normalizedName = `${entry.file.replace(/\.[^.]+$/, '')}.png`
      const normalizedPath = join(normalizedDir, normalizedName)
      const boardBuffer = await sharp(srcPath)
        .resize(boardSize, boardSize, { fit: 'fill', kernel: 'lanczos3' })
        .png({ compressionLevel: 6 })
        .toBuffer()
      writeFileSync(normalizedPath, boardBuffer)

      const qSize = boardSize / 2
      const origins = [
        [0, 0],
        [qSize, 0],
        [0, qSize],
        [qSize, qSize],
      ]

      for (let idx = 0; idx < 4; idx++) {
        const item = entry.items[idx]
        const [left, top] = origins[idx]
        const quad = await sharp(boardBuffer)
          .extract({ left, top, width: qSize, height: qSize })
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true })

        const preset = item.preset || entry.preset
        const matted = matteChromaKeyRaw(quad.data, quad.info.width, quad.info.height, preset)
        const framed = await frameMasterImage(matted.data, matted.width, matted.height, {
          fit: item.fit,
          masterSize: item.masterSize,
          contentRatio: item.contentRatio,
        })

        const masterPath = join(mastersDir, item.output)
        writeFileSync(masterPath, framed.buffer)
        const qa = await validateCutoutPng(framed.buffer, item.output)

        if (framed.touchedBoundary) {
          warnings.push(`${item.output} (${entry.file} ${QUADRANT_LABELS[idx]}) touched quadrant edge — check for clipping`)
        }
        if (qa.coverageRatio < 0.03) {
          warnings.push(`${item.output} has very low coverage (${qa.coverageRatio}) — verify content`)
        }

        const record = {
          entryId: entry.id,
          source: entry.file,
          mode: 'grid2x2',
          quadrant: QUADRANT_LABELS[idx],
          preset,
          category: item.category,
          icon: item.output,
          touchedBoundary: framed.touchedBoundary,
          ...qa,
        }
        qaItems.push(record)
        entryPreviewItems.push({ label: item.output, masterPath })
      }
    } else {
      // single 单图模式（横条装饰、和纸胶带、角标、插画、头像等）
      const item = entry.items[0]
      const raw = await sharp(srcPath)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      const preset = item.preset || entry.preset
      const matted = matteChromaKeyRaw(raw.data, raw.info.width, raw.info.height, preset)
      const framed = await frameMasterImage(matted.data, matted.width, matted.height, {
        fit: item.fit,
        masterSize: item.masterSize,
        contentRatio: item.contentRatio,
      })

      const masterPath = join(mastersDir, item.output)
      writeFileSync(masterPath, framed.buffer)
      const qa = await validateCutoutPng(framed.buffer, item.output)

      if (framed.touchedBoundary) {
        warnings.push(`${item.output} (${entry.file}) touched image border — check for clipping`)
      }

      qaItems.push({
        entryId: entry.id,
        source: entry.file,
        mode: 'single',
        fit: item.fit,
        preset,
        category: item.category,
        icon: item.output,
        touchedBoundary: framed.touchedBoundary,
        ...qa,
      })
      entryPreviewItems.push({ label: item.output, masterPath })
    }

    if (!options.skipPreviews) {
      const previewPath = join(previewsDir, `${entry.id}-preview.png`)
      await renderThreeBgPreview(entryPreviewItems, previewPath)
      previewFiles.push(previewPath)
    }

    // 运行时分级缩放 + pngquant 压缩（修复旧脚本记录压缩前字节数的缺陷）
    if (runtimeDir) {
      for (const item of entry.items) {
        const masterPath = join(mastersDir, item.output)
        const runtimePath = join(runtimeDir, item.output)
        await sharp(masterPath)
          .resize({
            width: item.runtimeMaxSize,
            height: item.runtimeMaxSize,
            fit: 'inside',
            withoutEnlargement: true,
            kernel: 'lanczos3',
          })
          .png({ compressionLevel: 9 })
          .toFile(runtimePath)

        const quantized = options.skipPngquant ? false : maybePngquant(runtimePath)
        const finalBytes = statSync(runtimePath).size
        const meta = await sharp(runtimePath).metadata()

        runtimeTotalBytes += finalBytes
        runtimeByCategory[item.category] = (runtimeByCategory[item.category] || 0) + 1
        runtimeFiles.push({
          file: item.output,
          category: item.category,
          width: meta.width,
          height: meta.height,
          bytes: finalBytes,
          quantized,
        })
      }
    }
  }

  // 全量运行时构建时清理已从清单移除的旧 PNG（局部 --only 模式绝不清理）
  let prunedRuntime = []
  if (runtimeDir && onlyFilter.length === 0 && options.pruneStale !== false) {
    const validNames = new Set(manifest.entries.flatMap((e) => e.items.map((i) => i.output)))
    for (const dirent of readdirSync(runtimeDir, { withFileTypes: true })) {
      if (dirent.isFile() && dirent.name.endsWith('.png') && !validNames.has(dirent.name)) {
        unlinkSync(join(runtimeDir, dirent.name))
        prunedRuntime.push(dirent.name)
      }
    }
  }

  let themeCoverage = null
  if (options.verifyTheme) {
    const masterList = readdirSync(mastersDir).filter((f) => f.endsWith('.png'))
    themeCoverage = verifyThemeCodeCoverage(resolvedTheme, masterList)
  }

  const report = {
    theme: resolvedTheme,
    manifest: relative(repoRoot, manifestPath) || manifestPath,
    partialFilter: onlyFilter,
    processedEntries: selectedEntries.length,
    processedAssets: qaItems.length,
    warningCount: warnings.length,
    warnings,
    previews: previewFiles.map((p) => relative(workDir, p)),
    runtime: runtimeDir
      ? {
          dir: relative(repoRoot, runtimeDir) || runtimeDir,
          count: runtimeFiles.length,
          byCategory: runtimeByCategory,
          totalBytes: runtimeTotalBytes,
          totalKiB: Number((runtimeTotalBytes / 1024).toFixed(1)),
          pruned: prunedRuntime,
          files: runtimeFiles,
        }
      : null,
    themeCoverage,
    assets: qaItems,
  }

  writeFileSync(qaOut, JSON.stringify(report, null, 2) + '\n', 'utf8')
  return report
}

export function parseChromaCliArgs(args = []) {
  const options = {
    only: [],
    overwrite: false,
    runtime: false,
    skipPreviews: false,
    skipPngquant: false,
    verifyTheme: false,
    pruneStale: true,
  }

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--') continue
    if (arg === '--theme') options.theme = args[++i]
    else if (arg === '--prefix') options.prefix = args[++i]
    else if (arg === '--work-dir') options.workDir = args[++i]
    else if (arg === '--manifest') options.manifest = args[++i]
    else if (arg === '--template') options.template = args[++i]
    else if (arg === '--boards-dir') options.boardsDir = args[++i]
    else if (arg === '--normalized-dir') options.normalizedDir = args[++i]
    else if (arg === '--singles-dir') options.singlesDir = args[++i]
    else if (arg === '--icons-dir') options.iconsDir = args[++i]
    else if (arg === '--previews-dir') options.previewsDir = args[++i]
    else if (arg === '--runtime-dir') {
      options.runtimeDir = args[++i]
      options.runtime = true
    } else if (arg === '--qa-out') options.qaOut = args[++i]
    else if (arg === '--only') options.only.push(args[++i])
    else if (arg === '--overwrite') options.overwrite = true
    else if (arg === '--runtime') options.runtime = true
    else if (arg === '--skip-previews') options.skipPreviews = true
    else if (arg === '--skip-pngquant') options.skipPngquant = true
    else if (arg === '--verify-theme') options.verifyTheme = true
    else if (arg === '--no-prune') options.pruneStale = false
    else throw new Error(`Unknown chroma workflow argument: ${arg}`)
  }

  return options
}
