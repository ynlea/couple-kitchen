import { strict as assert } from 'node:assert'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { getSharp } from './lib/sharp.mjs'
import {
  initThemeChromaWorkspace,
  loadChromaManifest,
  matteChromaKeyRaw,
  runChromaWorkflow,
  validateCutoutPng,
} from './lib/chroma-workflow.mjs'

const sharp = getSharp()

/**
 * 合成一张纯 #00FF00 绿幕测试图（可绘制矩形、圆形、抗锯齿软边与封闭绿幕孔洞）。
 */
function createGreenCanvas(width, height) {
  const buf = Buffer.alloc(width * height * 4)
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = 0
    buf[i + 1] = 255
    buf[i + 2] = 0
    buf[i + 3] = 255
  }
  return buf
}

function paintCircle(buf, width, height, cx, cy, r, rgba, softEdge = 1.5) {
  const [cr, cg, cb] = rgba
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d > r + softEdge) continue
      const alpha = d <= r - softEdge ? 1 : Math.max(0, Math.min(1, (r + softEdge - d) / (softEdge * 2)))
      const i = (y * width + x) * 4
      buf[i] = Math.round(cr * alpha + buf[i] * (1 - alpha))
      buf[i + 1] = Math.round(cg * alpha + buf[i + 1] * (1 - alpha))
      buf[i + 2] = Math.round(cb * alpha + buf[i + 2] * (1 - alpha))
      buf[i + 3] = 255
    }
  }
}

function paintRect(buf, width, height, x0, y0, x1, y1, rgb) {
  const [cr, cg, cb] = rgb
  for (let y = Math.max(0, y0); y < Math.min(height, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
      const i = (y * width + x) * 4
      buf[i] = cr
      buf[i + 1] = cg
      buf[i + 2] = cb
      buf[i + 3] = 255
    }
  }
}

test('illustration preset preserves warm olive-green leaves while keying exterior and enclosed green holes', async () => {
  const w = 160
  const h = 160
  const buf = createGreenCanvas(w, h)

  // 外圈深棕手绘描边 + 内部暖橄榄绿叶片 (150, 162, 84) + 中央封闭荧光绿镂空孔
  paintCircle(buf, w, h, 80, 80, 56, [74, 43, 38], 1.5)
  paintCircle(buf, w, h, 80, 80, 48, [150, 162, 84], 0.5)
  paintCircle(buf, w, h, 80, 80, 18, [74, 43, 38], 1.0)
  paintCircle(buf, w, h, 80, 80, 13, [0, 255, 0], 0.5)

  const matted = matteChromaKeyRaw(buf, w, h, 'illustration')

  // 1. 四角必须完全透明
  assert.equal(matted.data[3], 0)
  assert.equal(matted.data[(w - 1) * 4 + 3], 0)

  // 2. 暖橄榄绿叶片内部像素 (80, 45) 必须保持完全不透明且原色不被削绿
  const leafIdx = (45 * w + 80) * 4
  assert.equal(matted.data[leafIdx + 3], 255)
  assert.ok(matted.data[leafIdx + 1] >= 158, `olive leaf green channel altered: ${matted.data[leafIdx + 1]}`)

  // 3. 中心封闭荧光绿孔洞 (80, 80) 必须被抠空
  const holeIdx = (80 * w + 80) * 4
  assert.equal(matted.data[holeIdx + 3], 0)

  // 4. 通过像素级 PNG 校验（0 荧光绿残留）
  const png = await sharp(matted.data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()
  const qa = await validateCutoutPng(png, 'olive-donut.png')
  assert.equal(qa.greenResidue, 0)
  assert.ok(qa.semiTransparent > 0, 'expected smooth anti-aliased edge pixels')
})

test('initThemeChromaWorkspace scaffolds standard 24-board (96-icon) manifest and directories', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ck-chroma-init-'))
  try {
    const workDir = join(tmp, 'starry-cat')
    const res = initThemeChromaWorkspace({
      theme: 'starry-cat',
      prefix: 'cat',
      workDir,
    })

    assert.equal(res.boardCount, 24)
    assert.equal(res.iconCount, 96)
    assert.ok(existsSync(join(workDir, 'boards-generated')))
    assert.ok(existsSync(join(workDir, 'singles-generated')))
    assert.ok(existsSync(join(workDir, 'icons')))
    assert.ok(existsSync(join(workDir, 'previews')))

    const manifest = loadChromaManifest(res.manifestPath)
    assert.equal(manifest.theme, 'starry-cat')
    assert.equal(manifest.entries.length, 24)
    const allOutputs = manifest.entries.flatMap((e) => e.items.map((i) => i.output))
    assert.equal(allOutputs.length, 96)
    assert.ok(allOutputs.includes('cat-petal.png'))
    assert.ok(allOutputs.includes('mood-cat-face.png'))
    assert.ok(allOutputs.includes('today-cat-bookmark.png'))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('runChromaWorkflow processes grid2x2 + single non-square assets, --only filter, previews, and runtime optimization', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'ck-chroma-run-'))
  try {
    const workDir = join(tmp, 'work')
    const runtimeDir = join(tmp, 'runtime')
    mkdirSync(join(workDir, 'boards-generated'), { recursive: true })
    mkdirSync(join(workDir, 'singles-generated'), { recursive: true })

    // 1. 构造一张 512x512 的 2x2 绿幕图板（4 象限各一个彩色圆）
    const boardBuf = createGreenCanvas(512, 512)
    paintCircle(boardBuf, 512, 512, 128, 128, 70, [236, 117, 156], 1.5)
    paintCircle(boardBuf, 512, 512, 384, 128, 70, [239, 138, 82], 1.5)
    paintCircle(boardBuf, 512, 512, 128, 384, 70, [130, 178, 154], 1.5)
    paintCircle(boardBuf, 512, 512, 384, 384, 70, [120, 90, 80], 1.5)
    await sharp(boardBuf, { raw: { width: 512, height: 512, channels: 4 } })
      .png()
      .toFile(join(workDir, 'boards-generated', '01-tabs.png'))

    // 2. 构造一张 600x160 的宽幅横条分割线单图（验证 single + fit:trim 保留宽比例）
    const bannerBuf = createGreenCanvas(600, 160)
    paintRect(bannerBuf, 600, 160, 40, 58, 560, 102, [232, 136, 168])
    await sharp(bannerBuf, { raw: { width: 600, height: 160, channels: 4 } })
      .png()
      .toFile(join(workDir, 'singles-generated', 'wide-divider.png'))

    const manifest = {
      theme: 'demo-theme',
      defaults: { preset: 'illustration', boardSize: 512, masterSize: 256 },
      boards: [
        {
          id: '01-tabs',
          file: '01-tabs.png',
          category: 'ui',
          icons: ['menu.png', 'orders.png', 'discover.png', 'profile.png'],
        },
      ],
      singles: [
        {
          id: 'wide-divider',
          file: 'wide-divider.png',
          output: 'demo-divider.png',
          category: 'decoration',
          fit: 'trim',
          masterSize: 512,
          runtimeMaxSize: 320,
        },
      ],
    }
    writeFileSync(join(workDir, 'theme-assets.manifest.json'), JSON.stringify(manifest, null, 2))

    // 局部 --only 模式先只跑单图
    const partial = await runChromaWorkflow({
      theme: 'demo-theme',
      workDir,
      only: ['wide-divider'],
      overwrite: true,
    })
    assert.equal(partial.processedEntries, 1)
    assert.equal(partial.processedAssets, 1)
    const dividerMeta = await sharp(join(workDir, 'icons', 'demo-divider.png')).metadata()
    assert.ok(dividerMeta.width > dividerMeta.height * 3, `expected wide aspect preserved, got ${dividerMeta.width}x${dividerMeta.height}`)

    // 全量模式含运行时压缩与三底色预览
    const full = await runChromaWorkflow({
      theme: 'demo-theme',
      workDir,
      runtimeDir,
      overwrite: true,
    })
    assert.equal(full.processedEntries, 2)
    assert.equal(full.processedAssets, 5)
    assert.equal(full.warningCount, 0)
    assert.equal(full.runtime.count, 5)
    assert.ok(full.runtime.totalBytes > 0)
    assert.ok(existsSync(join(workDir, 'previews', '01-tabs-preview.png')))
    assert.ok(existsSync(join(workDir, 'previews', 'wide-divider-preview.png')))

    // 校验运行时尺寸分级（ui <= 128, custom runtimeMaxSize <= 320）
    const menuRuntime = await sharp(join(runtimeDir, 'menu.png')).metadata()
    assert.equal(menuRuntime.width, 128)
    assert.equal(menuRuntime.height, 128)

    const dividerRuntime = await sharp(join(runtimeDir, 'demo-divider.png')).metadata()
    assert.ok(dividerRuntime.width <= 320 && dividerRuntime.width > dividerRuntime.height * 3)

    // 校验 qa-report.json 落盘且可读
    const qa = JSON.parse(readFileSync(join(workDir, 'qa-report.json'), 'utf8'))
    assert.equal(qa.processedAssets, 5)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
