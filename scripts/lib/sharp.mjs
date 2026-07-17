import { spawnSync } from 'node:child_process'
import { mkdtempSync, copyFileSync, statSync, unlinkSync } from 'node:fs'
import { join, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
export const repoRoot = join(__dirname, '..', '..')

let _sharp = null
export function getSharp() {
  if (!_sharp) {
    const backendRequire = createRequire(join(repoRoot, 'backend', 'package.json'))
    _sharp = backendRequire('sharp')
  }
  return _sharp
}

export function hasPngquant() {
  const result = spawnSync('pngquant', ['--version'], { stdio: 'ignore', timeout: 3000 })
  return result.status === 0
}

export function maybePngquant(pngPath, quality = '60-80') {
  if (!hasPngquant()) return false

  const tmpDir = mkdtempSync(join(tmpdir(), 'ck-pngquant-'))
  const outPath = join(tmpDir, 'quant.png')
  try {
    const result = spawnSync('pngquant', ['--quality', quality, '--skip-if-larger', '--force', '--output', outPath, pngPath], {
      stdio: 'ignore', timeout: 30000,
    })
    if (result.status !== 0 && result.status !== 98 && result.status !== 99) return false
    if (!statSync(outPath, { throwIfNoEntry: false })?.size) return false
    if (statSync(outPath).size >= statSync(pngPath).size) return false
    copyFileSync(outPath, pngPath)
    return true
  } catch { return false }
  finally {
    try { unlinkSync(outPath) } catch {}
  }
}
