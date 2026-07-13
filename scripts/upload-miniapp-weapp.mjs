#!/usr/bin/env node
/**
 * Upload or preview the WeChat mini-program with miniprogram-ci.
 *
 * Usage:
 *   node scripts/upload-miniapp-weapp.mjs --version 1.0.1 --desc "release notes"
 *   node scripts/upload-miniapp-weapp.mjs --preview
 *   node scripts/upload-miniapp-weapp.mjs --build --check --version 1.0.1
 *
 * Env overrides:
 *   WECHAT_MP_APPID
 *   WECHAT_MP_PRIVATE_KEY_PATH
 *   WECHAT_MP_PROJECT_PATH
 *   WECHAT_MP_VERSION
 *   WECHAT_MP_DESC
 */

import { spawnSync } from 'node:child_process'
import dns from 'node:dns'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// WeChat upload IP whitelist is usually IPv4-only. Prefer IPv4 so the
// request egress matches the configured public IPv4 address.
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first')
}

// Local HTTP proxies (Clash etc.) often flip egress between IPv4/IPv6 and
// break the WeChat upload IP whitelist. Default to direct connection unless
// WECHAT_MP_KEEP_PROXY=1 is set.
if (process.env.WECHAT_MP_KEEP_PROXY !== '1') {
  for (const key of [
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'ALL_PROXY',
    'http_proxy',
    'https_proxy',
    'all_proxy'
  ]) {
    if (process.env[key]) {
      console.log(`[info] clearing ${key} for WeChat upload (set WECHAT_MP_KEEP_PROXY=1 to keep proxy)`)
      delete process.env[key]
    }
  }
  // Keep NO_PROXY broad so any residual agent still bypasses WeChat hosts.
  process.env.NO_PROXY = [
    process.env.NO_PROXY,
    'servicewechat.com',
    '.servicewechat.com',
    'weixin.qq.com',
    '.weixin.qq.com'
  ].filter(Boolean).join(',')
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const repoRoot = resolve(__dirname, '..')
const frontendDir = join(repoRoot, 'frontend')
const defaultPrivateKeyPath = join(repoRoot, '.runtime/wechat/upload-private.key')
const defaultProjectPath = frontendDir
const defaultQrcodePath = join(repoRoot, '.runtime/wechat/preview-qrcode.jpg')

function printHelp () {
  console.log(`Upload WeChat mini-program (miniprogram-ci)

Usage:
  node scripts/upload-miniapp-weapp.mjs [options]

Options:
  --version, -v <ver>   Version string (upload default: date-based)
  --desc, -d <text>     Upload / preview description
  --preview             Generate preview QR instead of upload
  --build               Run production weapp build first
  --check               Run release dist checks
  --check-only          Check release dist locally without a private key or network request
  --appid <id>          Mini-program appid
  --private-key <path>  Upload private key path
  --project-path <path> Path containing project.config.json (default: frontend)
  --qrcode-path <path>  Preview QR output path
  --robot <1-30>        CI robot id (default: 1)
  --help, -h            Show help

Defaults:
  appid         frontend/project.config.json or WECHAT_MP_APPID
  private key   .runtime/wechat/upload-private.key
  project path  frontend
`)
}

function parseArgs (argv) {
  const options = {
    version: process.env.WECHAT_MP_VERSION || '',
    desc: process.env.WECHAT_MP_DESC || '',
    preview: false,
    build: false,
    check: false,
    checkOnly: false,
    appid: process.env.WECHAT_MP_APPID || '',
    privateKeyPath: process.env.WECHAT_MP_PRIVATE_KEY_PATH || defaultPrivateKeyPath,
    projectPath: process.env.WECHAT_MP_PROJECT_PATH || defaultProjectPath,
    qrcodePath: defaultQrcodePath,
    robot: 1,
    help: false
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]

    switch (arg) {
      case '--help':
      case '-h':
        options.help = true
        break
      case '--preview':
        options.preview = true
        break
      case '--build':
        options.build = true
        break
      case '--check':
        options.check = true
        break
      case '--check-only':
        options.checkOnly = true
        break
      case '--version':
      case '-v':
        if (!next) throw new Error(`${arg} requires a value`)
        options.version = next
        i += 1
        break
      case '--desc':
      case '-d':
        if (!next) throw new Error(`${arg} requires a value`)
        options.desc = next
        i += 1
        break
      case '--appid':
        if (!next) throw new Error(`${arg} requires a value`)
        options.appid = next
        i += 1
        break
      case '--private-key':
        if (!next) throw new Error(`${arg} requires a value`)
        options.privateKeyPath = next
        i += 1
        break
      case '--project-path':
        if (!next) throw new Error(`${arg} requires a value`)
        options.projectPath = next
        i += 1
        break
      case '--qrcode-path':
        if (!next) throw new Error(`${arg} requires a value`)
        options.qrcodePath = next
        i += 1
        break
      case '--robot':
        if (!next) throw new Error(`${arg} requires a value`)
        options.robot = Number(next)
        i += 1
        break
      default:
        throw new Error(`Unknown argument: ${arg}`)
    }
  }

  return options
}

function resolvePath (value) {
  if (!value) return value
  return isAbsolute(value) ? value : resolve(repoRoot, value)
}

function readJson (filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'))
}

function readAppIdFromProjectConfig (projectPath) {
  const configPath = join(projectPath, 'project.config.json')
  if (!existsSync(configPath)) {
    throw new Error(`project.config.json not found: ${configPath}`)
  }

  const config = readJson(configPath)
  if (!config.appid || typeof config.appid !== 'string') {
    throw new Error(`appid missing in ${configPath}`)
  }
  return config.appid
}

function getDistPath (projectPath) {
  const config = readJson(join(projectPath, 'project.config.json'))
  return config.miniprogramRoot
    ? resolve(projectPath, config.miniprogramRoot)
    : projectPath
}

function defaultVersion () {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}.${pad(now.getHours())}${pad(now.getMinutes())}`
}

function run (command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    shell: false
  })

  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}`)
  }
}

function ensureDistReady (projectPath) {
  const distPath = getDistPath(projectPath)
  const appJson = join(distPath, 'app.json')
  if (!existsSync(appJson)) {
    throw new Error(
      `Mini-program build output not found: ${appJson}\n` +
      'Run with --build, or build first: pnpm --dir frontend build:weapp'
    )
  }
}

function listReleaseFiles (distPath) {
  const files = []

  function walk (dir) {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      const st = statSync(full)
      if (st.isDirectory()) {
        walk(full)
        continue
      }
      if (/\.(js|json|wxml|wxss)$/.test(name)) {
        files.push(full)
      }
    }
  }

  walk(distPath)
  return files
}

function checkReleaseDist (projectPath) {
  const distPath = getDistPath(projectPath)
  const appConfig = readJson(join(distPath, 'app.json'))
  const forbiddenApi = [
    /api\.example\.com/i,
    /localhost/i,
    /127\.0\.0\.1/,
    /10\.(?:\d{1,3}\.){2}\d{1,3}/,
    /172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}/,
    /192\.168\.\d{1,3}\.\d{1,3}/
  ]
  const forbiddenMock = [
    /本地调试登录/,
    /local-dev-user-one/,
    /mockOpenid/,
    /TARO_APP_ENABLE_MOCK_LOGIN/
  ]

  const files = listReleaseFiles(distPath)
  const apiHits = []
  const mockHits = []

  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    if (forbiddenApi.some((pattern) => pattern.test(text))) apiHits.push(file)
    if (forbiddenMock.some((pattern) => pattern.test(text))) mockHits.push(file)
  }

  if (apiHits.length > 0) {
    throw new Error(
      'Forbidden API base URL fragments found in mini-program dist:\n' +
      apiHits.slice(0, 20).map((file) => `  ${file}`).join('\n')
    )
  }

  if (mockHits.length > 0) {
    throw new Error(
      'Forbidden mock login fragments found in mini-program dist:\n' +
      mockHits.slice(0, 20).map((file) => `  ${file}`).join('\n')
    )
  }

  if (appConfig.tabBar?.custom === true) {
    const customTabBarFiles = [
      'index.json',
      'index.js',
      'index.wxml',
      'index.wxss'
    ]
    const missingFiles = customTabBarFiles.filter((name) => (
      !existsSync(join(distPath, 'custom-tab-bar', name))
    ))

    if (missingFiles.length > 0) {
      throw new Error(
        'Custom tab bar artifacts are missing from mini-program dist:\n' +
        missingFiles.map((name) => `  custom-tab-bar/${name}`).join('\n')
      )
    }

    const componentConfigPath = join(distPath, 'custom-tab-bar/index.json')
    const componentConfig = readJson(componentConfigPath)
    if (componentConfig.component !== true) {
      throw new Error(
        'custom-tab-bar/index.json must declare { "component": true }.'
      )
    }

    console.log('[ok] Custom tab bar artifacts and component declaration are complete.')
  }

  console.log('[ok] Mini-program dist has no placeholder/localhost/LAN API URLs.')
  console.log('[ok] Mini-program dist has no local mock login fragments.')
}

function loadMiniprogramCi () {
  const require = createRequire(join(frontendDir, 'package.json'))

  try {
    return require('miniprogram-ci')
  } catch {
    // continue
  }

  try {
    return require(join(frontendDir, 'node_modules/miniprogram-ci'))
  } catch {
    // continue
  }

  throw new Error(
    'miniprogram-ci is not installed.\n' +
    'Install it with:\n' +
    '  pnpm --dir frontend add -D miniprogram-ci'
  )
}

async function main () {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    printHelp()
    return
  }

  const projectPath = resolvePath(options.projectPath)

  if (options.build) {
    console.log('[build] pnpm --dir frontend build:weapp')
    run('pnpm', ['--dir', frontendDir, 'build:weapp'], repoRoot)
  }

  ensureDistReady(projectPath)

  if (options.checkOnly) {
    checkReleaseDist(projectPath)
    console.log('[check-only] done')
    return
  }

  const privateKeyPath = resolvePath(options.privateKeyPath)
  const qrcodePath = resolvePath(options.qrcodePath)
  const appid = options.appid || readAppIdFromProjectConfig(projectPath)

  if (!existsSync(privateKeyPath)) {
    throw new Error(
      `Upload private key not found: ${privateKeyPath}\n` +
      'Place the key at .runtime/wechat/upload-private.key or pass --private-key'
    )
  }

  if (!Number.isInteger(options.robot) || options.robot < 1 || options.robot > 30) {
    throw new Error('--robot must be an integer between 1 and 30')
  }

  // Always check before upload; preview checks only when --check is set.
  if (!options.preview || options.check) {
    checkReleaseDist(projectPath)
  }

  const version = options.version || defaultVersion()
  const desc = options.desc || (options.preview
    ? `preview ${new Date().toISOString()}`
    : `upload ${version}`)

  const ci = loadMiniprogramCi()
  const project = new ci.Project({
    appid,
    type: 'miniProgram',
    projectPath,
    privateKeyPath,
    ignores: [
      'node_modules/**/*',
      '**/node_modules/**/*',
      '.git/**/*',
      'src/**/*',
      'config/**/*',
      'types/**/*',
      '**/*.map',
      '**/.DS_Store'
    ]
  })

  // Taro already emitted production assets under dist/.
  // Keep CI packaging light to avoid re-running cssnano toolchain issues.
  const setting = {
    es6: false,
    es7: false,
    minify: false,
    codeProtect: false,
    minifyJS: false,
    minifyWXML: false,
    minifyWXSS: false,
    autoPrefixWXSS: false
  }

  if (options.preview) {
    mkdirSync(dirname(qrcodePath), { recursive: true })
    console.log(`[preview] appid=${appid}`)
    console.log(`[preview] project=${projectPath}`)
    console.log(`[preview] qrcode=${qrcodePath}`)

    const previewResult = await ci.preview({
      project,
      desc,
      setting,
      qrcodeFormat: 'image',
      qrcodeOutputDest: qrcodePath,
      robot: options.robot,
      onProgressUpdate: console.log
    })

    console.log('[preview] done')
    if (previewResult) console.log(JSON.stringify(previewResult, null, 2))
    console.log(`[preview] scan QR image: ${qrcodePath}`)
    return
  }

  console.log(`[upload] appid=${appid}`)
  console.log(`[upload] version=${version}`)
  console.log(`[upload] desc=${desc}`)
  console.log(`[upload] project=${projectPath}`)
  console.log(`[upload] privateKey=${privateKeyPath}`)

  const uploadResult = await ci.upload({
    project,
    version,
    desc,
    setting,
    robot: options.robot,
    onProgressUpdate: console.log
  })

  console.log('[upload] done')
  if (uploadResult) console.log(JSON.stringify(uploadResult, null, 2))
}

main().catch((error) => {
  console.error(`[error] ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
