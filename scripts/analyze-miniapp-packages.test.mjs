import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const analyzerPath = join(repoRoot, 'scripts/analyze-miniapp-packages.mjs')

function createFixture (appConfig) {
  const directory = mkdtempSync(join(tmpdir(), 'miniapp-package-analysis-'))
  writeFileSync(join(directory, 'app.json'), JSON.stringify(appConfig))
  return directory
}

function writeFixtureFile (directory, relativePath, content) {
  const filePath = join(directory, relativePath)
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, content)
}

function runAnalyzer (directory, ...args) {
  return spawnSync(process.execPath, [analyzerPath, '--dist', directory, '--largest', '1', ...args], {
    cwd: repoRoot,
    encoding: 'utf8'
  })
}

test('classifies root files as main and configured roots as subpackages', () => {
  const directory = createFixture({
    pages: ['pages/index'],
    subPackages: [{ root: 'package-a', pages: ['detail/index'] }]
  })

  try {
    writeFixtureFile(directory, 'app.js', 'main')
    writeFixtureFile(directory, 'package-a/detail/index.js', 'subpackage')

    const result = runAnalyzer(directory)

    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Main package:/)
    assert.match(result.stdout, /Subpackage package-a:/)
    assert.match(result.stdout, /package-a\/detail\/index\.js/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('rejects overlapping subpackage roots', () => {
  const directory = createFixture({
    pages: ['pages/index'],
    subPackages: [
      { root: 'package-a', pages: ['index'] },
      { root: 'package-a/nested', pages: ['index'] }
    ]
  })

  try {
    mkdirSync(join(directory, 'package-a/nested'), { recursive: true })

    const result = runAnalyzer(directory)

    assert.equal(result.status, 1)
    assert.match(result.stderr, /Overlapping subpackage roots/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('fails task targets when main-package reduction is insufficient', () => {
  const directory = createFixture({ pages: ['pages/index'] })

  try {
    writeFixtureFile(directory, 'app.js', 'x'.repeat(1024))

    const result = runAnalyzer(
      directory,
      '--task-targets',
      '--baseline-bytes', '1200',
      '--task-main-target-mib', '1',
      '--min-reduction-kib', '1'
    )

    assert.equal(result.status, 1)
    assert.match(result.stdout, /\[FAIL\] Main package reduction/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
