import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const uploadScriptPath = join(repoRoot, 'scripts/upload-miniapp-weapp.mjs')

function createFixture () {
  const directory = mkdtempSync(join(tmpdir(), 'miniapp-release-check-'))
  const distPath = join(directory, 'dist')
  mkdirSync(distPath)
  writeFileSync(join(directory, 'project.config.json'), JSON.stringify({
    appid: 'test-appid',
    miniprogramRoot: 'dist/'
  }))
  writeFileSync(join(distPath, 'app.json'), JSON.stringify({
    pages: ['pages/menu/index'],
    tabBar: {
      custom: true,
      list: [{ pagePath: 'pages/menu/index', text: 'menu' }]
    }
  }))
  return { directory, distPath }
}

function writeFixtureFile (distPath, relativePath, content = '') {
  const filePath = join(distPath, relativePath)
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, content)
}

function writeCustomTabBar (distPath, componentConfig = { component: true }) {
  writeFixtureFile(distPath, 'custom-tab-bar/index.json', JSON.stringify(componentConfig))
  writeFixtureFile(distPath, 'custom-tab-bar/index.js')
  writeFixtureFile(distPath, 'custom-tab-bar/index.wxml')
  writeFixtureFile(distPath, 'custom-tab-bar/index.wxss')
}

function runReleaseCheck (directory) {
  return spawnSync(process.execPath, [
    uploadScriptPath,
    '--project-path', directory,
    '--check-only'
  ], {
    cwd: repoRoot,
    encoding: 'utf8'
  })
}

test('rejects a custom tab bar with missing build artifacts', () => {
  const { directory } = createFixture()

  try {
    const result = runReleaseCheck(directory)

    assert.equal(result.status, 1)
    assert.match(result.stderr, /Custom tab bar artifacts are missing/)
    assert.match(result.stderr, /custom-tab-bar\/index\.json/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('rejects a custom tab bar without a component declaration', () => {
  const { directory, distPath } = createFixture()

  try {
    writeCustomTabBar(distPath, {})
    const result = runReleaseCheck(directory)

    assert.equal(result.status, 1)
    assert.match(result.stderr, /must declare \{ "component": true \}/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('accepts a complete custom tab bar build', () => {
  const { directory, distPath } = createFixture()

  try {
    writeCustomTabBar(distPath)
    const result = runReleaseCheck(directory)

    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Custom tab bar artifacts and component declaration are complete/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
