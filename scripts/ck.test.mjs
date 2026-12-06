import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cliPath = join(repoRoot, 'scripts/ck.mjs')

function runCli(args, options = {}) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, ...options.env },
    input: options.input,
    timeout: 60000,
  })
}

function createMiniappFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'miniapp-release-check-'))
  const distPath = join(directory, 'dist')
  mkdirSync(distPath)
  writeFileSync(join(directory, 'project.config.json'), JSON.stringify({
    appid: 'test-appid',
    miniprogramRoot: 'dist/',
  }))
  writeFileSync(join(distPath, 'app.json'), JSON.stringify({
    pages: ['pages/menu/index'],
    tabBar: {
      custom: true,
      list: [{ pagePath: 'pages/menu/index', text: 'menu' }],
    },
  }))
  return { directory, distPath }
}

function writeFixtureFile(distPath, relativePath, content = '') {
  const path = join(distPath, relativePath)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function writeCustomTabBar(distPath, config = { component: true }) {
  writeFixtureFile(distPath, 'custom-tab-bar/index.json', JSON.stringify(config))
  writeFixtureFile(distPath, 'custom-tab-bar/index.js')
  writeFixtureFile(distPath, 'custom-tab-bar/index.wxml')
  writeFixtureFile(distPath, 'custom-tab-bar/index.wxss')
}

function runReleaseCheck(directory) {
  return runCli(['miniapp', 'upload', '--', '--project-path', directory, '--check-only'])
}

test('lists the complete self-contained command set', () => {
  const result = runCli(['list'])

  assert.equal(result.status, 0, result.stderr)
  for (const command of [
    'backend dev', 'backend deploy', 'stack infra', 'stack deploy',
    'miniapp build', 'miniapp local', 'miniapp check', 'miniapp upload', 'api smoke',
    'yueya release', 'yueya status',
  ]) {
    assert.match(result.stdout, new RegExp(command.replace('-', '\\-')))
  }
})

test('shows self-contained help without a delegated script', () => {
  const general = runCli(['--help'])
  const command = runCli(['help', 'backend', 'deploy'])

  assert.equal(general.status, 0, general.stderr)
  assert.match(general.stdout, /统一脚本/)
  assert.equal(command.status, 0, command.stderr)
  assert.match(command.stdout, /scripts\/ck\.mjs 内置/)
  assert.doesNotMatch(command.stdout, /deploy-stack\.sh/)
})

test('dry-run describes every internal workflow without executing it', () => {
  const cases = [
    [['backend', 'dev'], /docker compose up -d postgres minio/],
    [['backend', 'deploy'], /内置 Docker Compose 部署流程：backend/],
    [['stack', 'infra'], /内置 Docker Compose 部署流程：infra/],
    [['stack', 'deploy'], /内置 Docker Compose 部署流程：deploy/],
    [['miniapp', 'build'], /pnpm --dir frontend build:weapp/],
    [['miniapp', 'local'], /写入 frontend\/.env\.development\.local/],
    [['miniapp', 'check'], /检查 frontend\/dist/],
    [['miniapp', 'upload', '--', '--check-only'], /仅执行本地发布检查/],
    [['api', 'smoke'], /9 项只读 GET 检查/],
    [['yueya', 'release', '--', '--scope', 'backend', '--version', '1.0.1'], /git tag backend\/v1\.0\.1/],
    [['yueya', 'release', '--', '--scope', 'backend', '--version', 'v2.0.0', '--watch'], /git push origin backend\/v2\.0\.0/],
    [['yueya', 'release', '--', '--scope', 'backend', '--dispatch', '--image-tag', 'manual-backend-1'], /gh workflow run/],
    [['yueya', 'status'], /api\.your-domain\.example\/api\/v1\/health/],
    [['theme', 'chroma-init', '--', '--theme', 'demo-cat'], /创建 source\/demo-cat\//],
    [['theme', 'chroma-build', '--', '--theme', 'demo-cat', '--runtime'], /执行软边绿幕抠图与像素验收/],
  ]

  for (const [command, expected] of cases) {
    const separator = command.indexOf('--')
    const args = separator >= 0
      ? [...command.slice(0, separator), '--dry-run', ...command.slice(separator)]
      : [...command, '--dry-run']
    const result = runCli(args)
    assert.equal(result.status, 0, `${args.join(' ')}\n${result.stderr}`)
    assert.match(result.stdout, /scripts\/ck\.mjs 内置/)
    assert.match(result.stdout, expected)
  }
})

test('supports legacy PowerShell-style option names inside the unified command', () => {
  const result = runCli([
    'backend', 'dev', '--yes', '--dry-run', '--', '-Port', '3001', '-Restart',
  ])

  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /PORT=3001/)
})

test('rejects dangerous workflows without confirmation', () => {
  for (const command of [
    ['backend', 'deploy'], ['stack', 'infra'],
    ['stack', 'deploy'], ['miniapp', 'local'],
    ['yueya', 'release', '--', '--scope', 'backend', '--version', '1.0.1'],
  ]) {
    const result = runCli(command)
    assert.equal(result.status, 3, `${command.join(' ')}\n${result.stderr}`)
    assert.match(result.stderr, /危险操作检测/)
    assert.match(result.stderr, /添加 --yes/)
  }
})

test('rejects formal mini-program upload without confirmation', () => {
  const result = runCli(['miniapp', 'upload', '--', '--version', '1.0.1'])

  assert.equal(result.status, 3)
  assert.match(result.stderr, /微信小程序正式上传/)
})

test('preview and check-only upload modes are safe', () => {
  for (const mode of ['--preview', '--check-only']) {
    const result = runCli(['miniapp', 'upload', '--dry-run', '--', mode])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /风险：只读\/预览/)
  }
})

test('reports command and argument usage errors', () => {
  const unknown = runCli(['unknown', 'thing'])
  const incomplete = runCli(['backend'])
  const extraDeployArg = runCli(['stack', 'deploy', '--dry-run', '--', 'unexpected'])
  const yueyaMissingScope = runCli(['yueya', 'release', '--dry-run', '--', '--version', '1.0.1'])
  const yueyaBadScope = runCli(['yueya', 'release', '--dry-run', '--', '--scope', 'web', '--version', '1.0.1'])

  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /未知命令/)
  assert.equal(incomplete.status, 2)
  assert.match(incomplete.stderr, /缺少动作/)
  assert.equal(extraDeployArg.status, 2)
  assert.match(extraDeployArg.stderr, /不接受额外参数/)
  assert.equal(yueyaMissingScope.status, 2)
  assert.match(yueyaMissingScope.stderr, /--scope/)
  assert.equal(yueyaBadScope.status, 2)
  assert.match(yueyaBadScope.stderr, /--scope/)
})

test('returns 127 when Docker is unavailable', () => {
  const result = runCli(['stack', 'infra', '--yes'], {
    env: { CK_DOCKER: join(tmpdir(), 'missing-couple-kitchen-docker') },
  })

  assert.equal(result.status, 127, result.stderr)
  assert.match(result.stderr, /未找到 docker/)
})

test('returns 127 when pnpm is unavailable', () => {
  const result = runCli(['miniapp', 'build'], {
    env: { CK_PNPM: join(tmpdir(), 'missing-couple-kitchen-pnpm') },
  })

  assert.equal(result.status, 127, result.stderr)
  assert.match(result.stderr, /未找到 pnpm/)
})

test('yes bypasses upload confirmation and reports a missing project', () => {
  const missingProject = join(tmpdir(), 'missing-couple-kitchen-project')
  const result = runCli([
    'miniapp', 'upload', '--yes', '--', '--version', '1.0.1', '--project-path', missingProject,
  ])

  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stderr, /添加 --yes/)
  assert.match(result.stderr, /project\.config\.json/)
})

test('rejects a custom tab bar with missing build artifacts', () => {
  const { directory } = createMiniappFixture()
  try {
    const result = runReleaseCheck(directory)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /自定义标签栏产物缺失/)
    assert.match(result.stderr, /custom-tab-bar\/index\.json/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('rejects a custom tab bar without a component declaration', () => {
  const { directory, distPath } = createMiniappFixture()
  try {
    writeCustomTabBar(distPath, {})
    const result = runReleaseCheck(directory)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /必须声明/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('accepts a complete custom tab bar build', () => {
  const { directory, distPath } = createMiniappFixture()
  try {
    writeCustomTabBar(distPath)
    const result = runReleaseCheck(directory)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /自定义标签栏产物完整/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('the unified script does not reference removed workflow scripts', () => {
  const source = readFileSync(cliPath, 'utf8')
  for (const oldScript of [
    'deploy-backend.sh', 'deploy-stack.sh', 'start-backend-dev.ps1',
    'build-miniapp-weapp.ps1', 'check-miniapp-release.ps1',
    'setup-miniapp-local-debug.ps1', 'smoke-journal-api.sh', 'upload-miniapp-weapp.mjs',
  ]) {
    assert.doesNotMatch(source, new RegExp(oldScript.replaceAll('.', '\\.')))
  }
})
