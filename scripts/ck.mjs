#!/usr/bin/env node

import { spawn, spawnSync } from 'node:child_process'
import dns from 'node:dns'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { networkInterfaces } from 'node:os'
import { createInterface } from 'node:readline/promises'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { processHealthCycleBoards } from './lib/process-boards.mjs'
import { optimizeWarmCreamIcons } from './lib/optimize-icons.mjs'
import { generateSakuraAssets } from './lib/generate-sakura.mjs'
import {
  initThemeChromaWorkspace,
  parseChromaCliArgs,
  runChromaWorkflow,
} from './lib/chroma-workflow.mjs'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, '..')
const backendDir = join(repoRoot, 'backend')
const frontendDir = join(repoRoot, 'frontend')
const runtimeDir = join(repoRoot, '.runtime')
const releaseAnnouncementManifestPath = join(repoRoot, 'docs', 'release-announcement.json')

const EXIT_USAGE = 2
const EXIT_CONFIRMATION_REQUIRED = 3
const EXIT_RUNTIME_MISSING = 127
const DEFAULT_API_BASE_URL = (process.env.CK_API_BASE_URL || process.env.TARO_APP_API_BASE_URL || 'https://api.your-domain.example/api/v1').replace(/\/$/, '')
const YUEYA_RELEASE_SCOPES = new Set(['backend'])
const YUEYA_DEFAULT_REMOTE = 'origin'
const YUEYA_DEFAULT_BRANCH = 'main'
const YUEYA_WORKFLOW_FILE = 'deploy-yueya.yml'
const YUEYA_WORKFLOW_NAME = 'Deploy yueya'
const YUEYA_PUBLIC_API_HEALTH = `${DEFAULT_API_BASE_URL}/health`

class CliError extends Error {
  constructor(message, exitCode = 1) {
    super(message)
    this.exitCode = exitCode
  }
}

const commands = [
  {
    group: 'backend',
    action: 'dev',
    title: '启动本地后端开发环境',
    risk: '中',
    example: 'node scripts/ck.mjs backend dev -- --port 3001 --restart',
  },
  {
    group: 'backend',
    action: 'deploy',
    title: '备份、迁移并部署后端',
    risk: '高',
    confirmation: {
      operation: '后端生产式部署',
      impact: '备份数据库、构建镜像、执行迁移并替换后端容器',
      consequence: '配置或镜像异常可能造成后端短暂不可用',
    },
    example: 'node scripts/ck.mjs backend deploy --yes',
  },
  {
    group: 'stack',
    action: 'infra',
    title: '启动 PostgreSQL、MinIO 与 Redis',
    risk: '高',
    confirmation: {
      operation: '基础设施部署',
      impact: '创建或启动数据库、对象存储、缓存容器和持久化卷',
      consequence: '端口或项目名配置错误可能连接到非预期数据卷',
    },
    example: 'node scripts/ck.mjs stack infra --yes',
  },
  {
    group: 'stack',
    action: 'deploy',
    title: '部署完整服务端栈',
    risk: '高',
    confirmation: {
      operation: '完整服务端部署',
      impact: '启动基础设施、备份和迁移数据库，并替换后端容器',
      consequence: '会造成后端短暂中断',
    },
    example: 'node scripts/ck.mjs stack deploy --yes',
  },
  {
    group: 'miniapp',
    action: 'build',
    title: '构建微信小程序',
    risk: '低',
    example: 'node scripts/ck.mjs miniapp build -- --type-check --lint',
  },
  {
    group: 'miniapp',
    action: 'local',
    title: '配置小程序本地联调环境',
    risk: '中',
    confirmation: {
      operation: '写入小程序本地联调配置',
      impact: '更新本地前端环境文件，并可选择修改后端模拟登录配置',
      consequence: '错误的地址或配置可能导致本地联调失败',
    },
    example: 'node scripts/ck.mjs miniapp local --yes -- --build',
  },
  {
    group: 'miniapp',
    action: 'check',
    title: '检查小程序发布产物',
    risk: '只读',
    example: 'node scripts/ck.mjs miniapp check',
  },
  {
    group: 'miniapp',
    action: 'upload',
    title: '上传或预览微信小程序',
    risk: '动态',
    confirmation: {
      operation: '微信小程序正式上传',
      impact: '向微信平台上传新的小程序版本',
      consequence: '错误版本或构建产物会进入微信版本管理',
    },
    example: 'node scripts/ck.mjs miniapp upload -- --preview',
  },
  {
    group: 'miniapp',
    action: 'release',
    title: '构建并通过 yueya 上传小程序',
    risk: '高',
    confirmation: {
      operation: '微信小程序正式上传（经 yueya 固定出口）',
      impact: '构建生产产物并上传新的小程序版本',
      consequence: '错误版本或构建产物会进入微信版本管理',
    },
    example: 'node scripts/ck.mjs miniapp release --yes -- --version 1.0.3 --desc "..."',
  },
  {
    group: 'api',
    action: 'smoke',
    title: '执行手帐接口只读冒烟检查',
    risk: '只读',
    example: 'ACCESS_TOKEN=... node scripts/ck.mjs api smoke',
  },
  {
    group: 'miniapp',
    action: 'analyze',
    title: '分析小程序包体积',
    risk: '只读',
    example: 'node scripts/ck.mjs miniapp analyze -- --dist frontend/dist --task-targets',
  },
  {
    group: 'theme',
    action: 'generate-sakura',
    title: '生成樱花主题资源',
    risk: '只读',
    example: 'node scripts/ck.mjs theme generate-sakura',
  },
  {
    group: 'theme',
    action: 'optimize-icons',
    title: '优化暖橙奶油运行时图标',
    risk: '只读',
    example: 'node scripts/ck.mjs theme optimize-icons',
  },
  {
    group: 'theme',
    action: 'process-boards',
    title: '处理健康周期看板图标',
    risk: '只读',
    example: 'node scripts/ck.mjs theme process-boards',
  },
  {
    group: 'theme',
    action: 'chroma-init',
    title: '初始化新主题绿幕素材工作目录与 24 组清单',
    risk: '低',
    example: 'node scripts/ck.mjs theme chroma-init -- --theme starry-cat --prefix cat',
  },
  {
    group: 'theme',
    action: 'chroma-build',
    title: '批量绿幕抠图、生成三底色验收图并压缩运行时图标',
    risk: '低',
    example: 'node scripts/ck.mjs theme chroma-build -- --theme starry-cat --runtime --overwrite',
  },
  {
    group: 'yueya',
    action: 'release',
    title: '通过 Git tag 触发 yueya 生产部署',
    risk: '高',
    confirmation: {
      operation: 'yueya 生产发布',
      impact: '创建并推送部署 tag（或 workflow_dispatch），触发 GitHub Actions 构建镜像并在 yueya 替换容器',
      consequence: '后端或管理端会短暂中断；错误版本会进入生产环境',
    },
    example: 'node scripts/ck.mjs yueya release --yes -- --scope backend --version 1.0.1',
  },
  {
    group: 'yueya',
    action: 'status',
    title: '检查 yueya 生产 HTTPS 健康状态',
    risk: '只读',
    example: 'node scripts/ck.mjs yueya status',
  },
]

function findCommand(group, action) {
  return commands.find((command) => command.group === group && command.action === action)
}

function parseEntryArgs(args) {
  const forwarded = []
  let yes = false
  let dryRun = false
  let passthrough = false

  for (const arg of args) {
    if (!passthrough && arg === '--') {
      passthrough = true
      continue
    }
    if (!passthrough && arg === '--yes') {
      yes = true
      continue
    }
    if (!passthrough && arg === '--dry-run') {
      dryRun = true
      continue
    }
    forwarded.push(arg)
  }

  return { forwarded, yes, dryRun }
}

function hasEntryHelp(args) {
  const separator = args.indexOf('--')
  const entryArgs = separator >= 0 ? args.slice(0, separator) : args
  return entryArgs.includes('--help') || entryArgs.includes('-h')
}

function getEffectiveRisk(command, args) {
  if (command.group === 'miniapp' && command.action === 'upload') {
    return args.includes('--preview') || args.includes('--check-only') ? '只读/预览' : '高'
  }
  return command.risk
}

function needsConfirmation(command, args) {
  if (!command.confirmation) return false
  return !(
    command.group === 'miniapp' &&
    command.action === 'upload' &&
    (args.includes('--preview') || args.includes('--check-only'))
  )
}

function quoteForDisplay(value) {
  if (/^[A-Za-z0-9_./:=@+-]+$/.test(value)) return value
  return JSON.stringify(value)
}

function formatCommand(command, args) {
  return [command, ...args].map(quoteForDisplay).join(' ')
}

function resolvePath(value) {
  return isAbsolute(value) ? resolve(value) : resolve(repoRoot, value)
}

function requireValue(args, index, option) {
  const value = args[index + 1]
  if (!value || value.startsWith('-')) throw new CliError(`${option} 缺少参数值。`, EXIT_USAGE)
  return value
}

function parsePositiveInteger(value, option) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new CliError(`${option} 必须是正整数。`, EXIT_USAGE)
  }
  return parsed
}

function printGeneralHelp() {
  console.log(`情侣厨房统一脚本

用法：
  node scripts/ck.mjs <命令组> <动作> [--yes] [--dry-run] [-- 命令参数]
  node scripts/ck.mjs list
  node scripts/ck.mjs help [命令组] [动作]

入口参数：
  --dry-run  仅展示内部步骤和外部命令，不执行
  --yes      跳过高风险操作的交互确认
  --         后续参数交给对应命令解析

运行 node scripts/ck.mjs list 查看全部命令。`)
}

function printCommandList(group) {
  const selected = group ? commands.filter((command) => command.group === group) : commands
  if (selected.length === 0) throw new CliError(`未知命令组：${group}`, EXIT_USAGE)
  console.log('可用命令：')
  for (const command of selected) {
    console.log(`  ${`${command.group} ${command.action}`.padEnd(18)} [${command.risk}] ${command.title}`)
  }
}

function printCommandHelp(command) {
  console.log(`${command.group} ${command.action}：${command.title}

风险等级：${command.risk}
实现方式：scripts/ck.mjs 内置
示例：${command.example}`)
}

async function confirmDangerousOperation(command) {
  const confirmation = command.confirmation
  console.error('⚠️ 危险操作检测！')
  console.error('')
  console.error(`操作类型：${confirmation.operation}`)
  console.error(`影响范围：${confirmation.impact}`)
  console.error(`风险评估：${confirmation.consequence}`)
  console.error('')

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new CliError('当前为非交互环境，未执行。确认风险后请添加 --yes。', EXIT_CONFIRMATION_REQUIRED)
  }

  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await terminal.question('请确认是否继续？请输入“确认”：')
    if (answer.trim() !== '确认') throw new CliError('操作已取消。', EXIT_CONFIRMATION_REQUIRED)
  } finally {
    terminal.close()
  }
}

function getExecutable(name, overrideName) {
  const override = process.env[overrideName]
  if (override) return override
  if (process.platform === 'win32' && name === 'pnpm') return 'pnpm.cmd'
  return name
}

function commandExists(command, args = ['--version']) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: 'ignore',
    shell: false,
    timeout: 5000,
  })
  return !result.error && result.status === 0
}

function requireExecutable(name, overrideName) {
  const command = getExecutable(name, overrideName)
  if (!commandExists(command)) {
    throw new CliError(`未找到 ${name}，请先安装并加入 PATH。`, EXIT_RUNTIME_MISSING)
  }
  return command
}

function runProcess(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd || repoRoot,
    env: options.env || process.env,
    encoding: options.encoding,
    stdio: options.stdio || (options.capture ? 'pipe' : 'inherit'),
    shell: false,
    timeout: options.timeout,
  })

  if (result.error) {
    if (options.allowFailure) return result
    const missing = result.error.code === 'ENOENT'
    throw new CliError(
      missing ? `运行时不可用：${command}` : `无法执行 ${command}：${result.error.message}`,
      missing ? EXIT_RUNTIME_MISSING : 1,
    )
  }
  if (result.status !== 0 && !options.allowFailure) {
    const detail = options.capture && result.stderr ? `\n${String(result.stderr).trim()}` : ''
    throw new CliError(`${formatCommand(command, args)} 执行失败，退出码 ${result.status}${detail}`)
  }
  return result
}

function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}

async function fetchStatus(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeout || 3000)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    return response.status
  } catch {
    return 0
  } finally {
    clearTimeout(timer)
  }
}

async function waitForHttp200(name, url, attempts = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const status = await fetchStatus(url)
    if (status === 200) {
      console.log(`${name} 健康检查返回 200`)
      return
    }
    console.log(`  ${name} 第 ${attempt} 次检查：status=${status}`)
    await sleep(delayMs)
  }
  throw new CliError(`${name} 健康检查失败：${url}`)
}

function composeBaseArgs() {
  return ['compose', '-p', process.env.DEPLOY_PROJECT_NAME || 'mneu-backend']
}

function deployConfig() {
  const projectName = process.env.DEPLOY_PROJECT_NAME || 'mneu-backend'
  return {
    projectName,
    postgresContainer: process.env.POSTGRES_CONTAINER || `${projectName}-postgres-1`,
    backendContainer: process.env.BACKEND_CONTAINER || `${projectName}-backend-api-1`,
    postgresDb: process.env.POSTGRES_DB || 'couple_meal',
    postgresUser: process.env.POSTGRES_USER || 'couple_meal',
    backupDir: resolvePath(process.env.BACKUP_DIR || '.runtime/database-backups'),
  }
}

function dockerContainerExists(docker, name) {
  return runProcess(docker, ['inspect', name], { capture: true, allowFailure: true }).status === 0
}

function saveRollbackImage(docker, container, imageName, stamp) {
  if (!dockerContainerExists(docker, container)) return
  const inspect = runProcess(docker, ['inspect', '--format', '{{.Image}}', container], {
    capture: true,
    encoding: 'utf8',
  })
  const imageId = inspect.stdout.trim()
  const tag = `${imageName}:rollback-${stamp}`
  const imageExists = runProcess(docker, ['image', 'inspect', imageId], {
    capture: true,
    allowFailure: true,
  }).status === 0
  if (imageExists) {
    runProcess(docker, ['tag', imageId, tag])
    console.log(`已保存回滚镜像：${tag}`)
    return
  }
  const committed = runProcess(docker, ['commit', container, tag], {
    capture: true,
    allowFailure: true,
  })
  if (committed.status === 0) console.log(`已保存回滚镜像：${tag}`)
}

async function ensureInfrastructure(docker) {
  console.log('=== 启动 PostgreSQL、MinIO 与 Redis ===')
  runProcess(docker, [...composeBaseArgs(), 'up', '-d', 'postgres', 'minio', 'redis'])
  const config = deployConfig()
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const ready = runProcess(
      docker,
      ['exec', config.postgresContainer, 'pg_isready', '--username', config.postgresUser, '--dbname', config.postgresDb],
      { capture: true, allowFailure: true },
    ).status === 0
    if (ready) {
      console.log('PostgreSQL 已就绪')
      return
    }
    await sleep(1000)
  }
  throw new CliError('PostgreSQL 未在限定时间内就绪。')
}

function utcStamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

function backupDatabase(docker, stamp) {
  const config = deployConfig()
  mkdirSync(config.backupDir, { recursive: true })
  const backupPath = join(config.backupDir, `couple-meal-${stamp}.dump`)
  console.log('=== 备份 PostgreSQL ===')
  const result = runProcess(
    docker,
    ['exec', config.postgresContainer, 'pg_dump', '--username', config.postgresUser, '--dbname', config.postgresDb, '--format', 'custom'],
    { capture: true },
  )
  writeFileSync(backupPath, result.stdout)
  if (statSync(backupPath).size === 0) throw new CliError(`数据库备份为空：${backupPath}`)
  console.log(`备份已保存：${relative(repoRoot, backupPath)}`)
}

async function deployBackend(docker) {
  await ensureInfrastructure(docker)
  const config = deployConfig()
  const stamp = utcStamp()
  const imageName = `${config.projectName}-backend-api`
  saveRollbackImage(docker, config.backendContainer, imageName, stamp)
  backupDatabase(docker, stamp)
  console.log('=== 构建后端镜像 ===')
  runProcess(docker, [...composeBaseArgs(), 'build', 'backend-api'])
  console.log('=== 执行 Prisma 迁移 ===')
  runProcess(docker, [...composeBaseArgs(), 'run', '--rm', 'backend-api', './node_modules/.bin/prisma', 'migrate', 'deploy'])
  console.log('=== 替换后端容器 ===')
  runProcess(docker, [...composeBaseArgs(), 'up', '-d', '--no-deps', '--force-recreate', 'backend-api'])
  await waitForHttp200('backend', 'http://127.0.0.1:3000/api/v1/health')
}

async function runDeployAction(action) {
  const docker = requireExecutable('docker', 'CK_DOCKER')
  if (action === 'infra') return ensureInfrastructure(docker)
  return deployBackend(docker)
}

function normalizeYueyaReleaseVersion(version) {
  const raw = String(version || '').trim()
  if (!raw) throw new CliError('请通过 --version 指定版本号，例如 1.0.1。', EXIT_USAGE)
  if (raw.includes('/')) {
    throw new CliError('版本号不要带 scope 前缀，请用 --scope 指定。', EXIT_USAGE)
  }
  const bare = /^v/i.test(raw) ? raw.slice(1) : raw
  if (!/^\d+\.\d+\.\d+([.+-][A-Za-z0-9.+-]+)?$/.test(bare)) {
    throw new CliError(`版本号格式无效：${version}，期望如 1.0.1 或 v1.0.1。`, EXIT_USAGE)
  }
  return `v${bare}`
}

function parseYueyaReleaseArgs(args) {
  const options = {
    scope: '',
    version: '',
    remote: YUEYA_DEFAULT_REMOTE,
    ref: YUEYA_DEFAULT_BRANCH,
    watch: false,
    dispatch: false,
    imageTag: '',
    allowDirty: false,
    skipBranchCheck: false,
  }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--scope') {
      options.scope = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--version') {
      options.version = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--remote') {
      options.remote = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--ref') {
      options.ref = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--image-tag') {
      options.imageTag = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--watch') {
      options.watch = true
    } else if (arg === '--dispatch') {
      options.dispatch = true
    } else if (arg === '--allow-dirty') {
      options.allowDirty = true
    } else if (arg === '--skip-branch-check') {
      options.skipBranchCheck = true
    } else {
      throw new CliError(`未知 yueya release 参数：${arg}`, EXIT_USAGE)
    }
  }

  if (!YUEYA_RELEASE_SCOPES.has(options.scope)) {
    throw new CliError('--scope 必须是 backend（网页管理端已下线归档）。', EXIT_USAGE)
  }

  if (options.dispatch) {
    if (options.imageTag) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(options.imageTag)) {
        throw new CliError(`image-tag 无效：${options.imageTag}`, EXIT_USAGE)
      }
    } else if (options.version) {
      const version = normalizeYueyaReleaseVersion(options.version)
      options.imageTag = `${options.scope}-${version}`
      options.version = version
    } else {
      throw new CliError('workflow_dispatch 模式需要 --version 或 --image-tag。', EXIT_USAGE)
    }
  } else {
    if (options.imageTag) {
      throw new CliError('仅 --dispatch 时可使用 --image-tag。', EXIT_USAGE)
    }
    const version = normalizeYueyaReleaseVersion(options.version)
    options.version = version
    options.gitTag = `${options.scope}/${version}`
  }

  return options
}

function gitCapture(git, args) {
  return runProcess(git, args, { capture: true, encoding: 'utf8' })
}

function assertYueyaReleaseGitState(git, options) {
  gitCapture(git, ['rev-parse', '--is-inside-work-tree'])

  if (!options.allowDirty) {
    const status = gitCapture(git, ['status', '--porcelain'])
    if (status.stdout.trim()) {
      throw new CliError('工作区不干净。提交或暂存变更后再发布，或使用 --allow-dirty。')
    }
  }

  if (!options.skipBranchCheck) {
    const branch = gitCapture(git, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim()
    if (branch !== YUEYA_DEFAULT_BRANCH) {
      throw new CliError(
        `当前分支是 ${branch}，生产发布默认要求在 ${YUEYA_DEFAULT_BRANCH}。如需跳过请加 --skip-branch-check。`,
      )
    }
  }
}

function assertGitTagAvailable(git, remote, gitTag) {
  const local = runProcess(git, ['rev-parse', '--verify', `refs/tags/${gitTag}`], {
    capture: true,
    encoding: 'utf8',
    allowFailure: true,
  })
  if (local.status === 0) {
    throw new CliError(`本地已存在 tag：${gitTag}`)
  }

  const remoteCheck = runProcess(git, ['ls-remote', '--tags', remote, `refs/tags/${gitTag}`], {
    capture: true,
    encoding: 'utf8',
    allowFailure: true,
  })
  if (remoteCheck.status === 0 && remoteCheck.stdout.trim()) {
    throw new CliError(`远程已存在 tag：${gitTag}`)
  }
}

function buildYueyaReleasePlan(options) {
  const steps = [
    `检查 git 工作区${options.allowDirty ? '（允许脏工作区）' : ''}`,
    options.skipBranchCheck
      ? '跳过分支检查'
      : `确认当前分支为 ${YUEYA_DEFAULT_BRANCH}`,
  ]

  if (options.dispatch) {
    steps.push(
      formatCommand('gh', [
        'workflow',
        'run',
        YUEYA_WORKFLOW_NAME,
        '--ref',
        options.ref,
        '-f',
        `scope=${options.scope}`,
        '-f',
        `image_tag=${options.imageTag}`,
      ]),
    )
  } else {
    steps.push(formatCommand('git', ['tag', options.gitTag]))
    steps.push(formatCommand('git', ['push', options.remote, options.gitTag]))
  }

  if (options.watch) {
    steps.push(`等待 GitHub Actions 工作流 ${YUEYA_WORKFLOW_FILE} 完成`)
  }
  steps.push(`公网健康检查：${YUEYA_PUBLIC_API_HEALTH}`)
  return steps
}

async function watchYueyaDeployRun(gh, timeoutMinutes = 45) {
  console.log(`=== 等待 GitHub Actions：${YUEYA_WORKFLOW_FILE} ===`)
  const deadline = Date.now() + timeoutMinutes * 60 * 1000
  let runId = ''

  while (Date.now() < deadline) {
    const listed = runProcess(
      gh,
      ['run', 'list', '--workflow', YUEYA_WORKFLOW_FILE, '--limit', '1', '--json', 'databaseId,status,conclusion,url,createdAt'],
      { capture: true, encoding: 'utf8', allowFailure: true },
    )
    if (listed.status === 0 && listed.stdout.trim()) {
      try {
        const rows = JSON.parse(listed.stdout)
        if (Array.isArray(rows) && rows[0]?.databaseId) {
          runId = String(rows[0].databaseId)
          console.log(`找到运行：${runId}${rows[0].url ? ` ${rows[0].url}` : ''}`)
          break
        }
      } catch {
        // retry
      }
    }
    await sleep(3000)
  }

  if (!runId) throw new CliError(`在 ${timeoutMinutes} 分钟内未找到 ${YUEYA_WORKFLOW_FILE} 运行记录。`)

  runProcess(gh, ['run', 'watch', runId, '--exit-status'])
  console.log(`Actions 已完成：${runId}`)
}

async function checkYueyaPublicHealth() {
  console.log('=== 检查 yueya 公网健康 ===')
  await waitForHttp200('yueya-api', YUEYA_PUBLIC_API_HEALTH, 12, 5000)
}

async function runYueyaRelease(args) {
  const options = parseYueyaReleaseArgs(args)
  const git = requireExecutable('git', 'CK_GIT')
  assertYueyaReleaseGitState(git, options)

  if (options.dispatch) {
    const gh = requireExecutable('gh', 'CK_GH')
    console.log(`=== workflow_dispatch 发布 scope=${options.scope} image_tag=${options.imageTag} ===`)
    runProcess(gh, [
      'workflow',
      'run',
      YUEYA_WORKFLOW_NAME,
      '--ref',
      options.ref,
      '-f',
      `scope=${options.scope}`,
      '-f',
      `image_tag=${options.imageTag}`,
    ])
    if (options.watch) await watchYueyaDeployRun(gh)
  } else {
    assertGitTagAvailable(git, options.remote, options.gitTag)
    console.log(`=== 创建并推送 tag：${options.gitTag} ===`)
    runProcess(git, ['tag', options.gitTag])
    try {
      runProcess(git, ['push', options.remote, options.gitTag])
    } catch (error) {
      runProcess(git, ['tag', '-d', options.gitTag], { allowFailure: true, capture: true })
      throw error
    }
    if (options.watch) {
      const gh = requireExecutable('gh', 'CK_GH')
      await watchYueyaDeployRun(gh)
    }
  }

  if (options.watch) await checkYueyaPublicHealth()
  else {
    console.log('已触发生产部署。查看进度：')
    console.log(`  gh run list --workflow ${YUEYA_WORKFLOW_FILE}`)
    console.log(`  或打开 GitHub Actions → ${YUEYA_WORKFLOW_NAME}`)
    console.log(`健康检查：curl -fsS ${YUEYA_PUBLIC_API_HEALTH}`)
  }
}

async function runYueyaStatus(args) {
  if (args.length > 0) throw new CliError('yueya status 不接受额外参数。', EXIT_USAGE)
  await checkYueyaPublicHealth()
  console.log('yueya 公网健康检查通过。')
}

function parseBackendDevArgs(args) {
  const options = { port: 3001, healthTimeout: 45, restart: false, skipDockerDesktop: false, skipMigrate: false }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (['--port', '-Port'].includes(arg)) {
      options.port = parsePositiveInteger(requireValue(args, index, arg), arg)
      index += 1
    } else if (['--health-timeout', '-HealthTimeoutSeconds'].includes(arg)) {
      options.healthTimeout = parsePositiveInteger(requireValue(args, index, arg), arg)
      index += 1
    } else if (['--restart', '-Restart'].includes(arg)) options.restart = true
    else if (['--skip-docker-desktop', '-SkipDockerDesktop'].includes(arg)) options.skipDockerDesktop = true
    else if (['--skip-migrate', '-SkipMigrate'].includes(arg)) options.skipMigrate = true
    else throw new CliError(`未知 backend dev 参数：${arg}`, EXIT_USAGE)
  }
  return options
}

function listeningProcessIds(port) {
  if (process.platform === 'win32') {
    const result = runProcess('netstat', ['-ano', '-p', 'tcp'], { capture: true, encoding: 'utf8', allowFailure: true })
    if (result.status !== 0) return []
    return [...new Set(result.stdout.split(/\r?\n/).flatMap((line) => {
      const match = line.match(/^\s*TCP\s+\S+:([0-9]+)\s+\S+\s+LISTENING\s+([0-9]+)\s*$/i)
      return match && Number(match[1]) === port ? [Number(match[2])] : []
    }))]
  }
  const result = runProcess('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], {
    capture: true,
    encoding: 'utf8',
    allowFailure: true,
  })
  if (result.error || result.status !== 0) return []
  return result.stdout.split(/\s+/).filter(Boolean).map(Number).filter(Number.isInteger)
}

async function ensureDockerReady(docker, skipDesktop) {
  if (runProcess(docker, ['info'], { capture: true, allowFailure: true }).status === 0) return
  if (skipDesktop || process.platform !== 'win32') throw new CliError('Docker 未运行。')
  const candidates = [
    process.env.DOCKER_DESKTOP_PATH,
    'E:\\Software\\Docker\\Docker Desktop.exe',
    join(process.env.ProgramFiles || 'C:\\Program Files', 'Docker', 'Docker', 'Docker Desktop.exe'),
  ].filter(Boolean)
  const desktop = candidates.find(existsSync)
  if (!desktop) throw new CliError('Docker 未运行，且未找到 Docker Desktop。')
  spawn(desktop, [], { detached: true, stdio: 'ignore', shell: false }).unref()
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await sleep(3000)
    if (runProcess(docker, ['info'], { capture: true, allowFailure: true }).status === 0) return
  }
  throw new CliError('Docker Desktop 未在 90 秒内就绪。')
}

async function runBackendDev(args) {
  const options = parseBackendDevArgs(args)
  if (!existsSync(join(backendDir, 'node_modules'))) throw new CliError('backend/node_modules 不存在，请先安装依赖。')
  if (!existsSync(join(backendDir, '.env'))) throw new CliError('backend/.env 不存在。')
  const healthUrl = `http://127.0.0.1:${options.port}/api/v1/health`
  if (await fetchStatus(healthUrl) === 200) {
    console.log(`[backend] 已运行：${healthUrl}`)
    return
  }

  const processIds = listeningProcessIds(options.port)
  if (processIds.length > 0 && !options.restart) {
    throw new CliError(`端口 ${options.port} 已被进程 ${processIds.join(', ')} 占用，请添加 --restart。`)
  }
  for (const processId of processIds) {
    if (process.platform === 'win32') runProcess('taskkill', ['/PID', String(processId), '/F'])
    else process.kill(processId, 'SIGTERM')
  }

  mkdirSync(runtimeDir, { recursive: true })
  const docker = requireExecutable('docker', 'CK_DOCKER')
  await ensureDockerReady(docker, options.skipDockerDesktop)
  runProcess(docker, ['compose', 'up', '-d', 'postgres', 'minio'])
  if (!options.skipMigrate) {
    const pnpm = requireExecutable('pnpm', 'CK_PNPM')
    runProcess(pnpm, ['--dir', 'backend', 'prisma:migrate:deploy'])
  }

  const nestCli = join(backendDir, 'node_modules', '@nestjs', 'cli', 'bin', 'nest.js')
  if (!existsSync(nestCli)) throw new CliError(`Nest CLI 不存在：${nestCli}`)
  const outLog = join(runtimeDir, 'backend.out.log')
  const errLog = join(runtimeDir, 'backend.err.log')
  const outFd = openSync(outLog, 'a')
  const errFd = openSync(errLog, 'a')
  const child = spawn(process.execPath, ['-r', 'dotenv/config', nestCli, 'start', '--watch'], {
    cwd: backendDir,
    env: { ...process.env, PORT: String(options.port) },
    detached: true,
    stdio: ['ignore', outFd, errFd],
    shell: false,
  })
  child.unref()
  closeSync(outFd)
  closeSync(errFd)
  console.log(`[backend] 已启动进程 ${child.pid}；日志：.runtime/backend.out.log / .runtime/backend.err.log`)
  await waitForHttp200('backend', healthUrl, options.healthTimeout, 1000)
  console.log(`[backend] Swagger：http://127.0.0.1:${options.port}/api/docs`)
}

function getPreferredLanIp() {
  const candidates = []
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family !== 'IPv4' || address.internal || address.address.startsWith('169.254.')) continue
      let rank = 1
      if (/vEthernet|Virtual|Tailscale|VMware|VirtualBox|Loopback/i.test(name)) rank = 2
      else if (/WLAN|Wi-Fi|Wireless|Ethernet|en|eth/i.test(name)) rank = 0
      candidates.push({ address: address.address, name, rank })
    }
  }
  candidates.sort((left, right) => left.rank - right.rank || left.name.localeCompare(right.name))
  if (!candidates[0]) throw new CliError('未找到局域网 IPv4 地址，请显式传入 --ip。')
  return candidates[0].address
}

function isLocalApiBaseUrl(value) {
  let host
  try {
    host = new URL(value).hostname.toLowerCase()
  } catch {
    return false
  }
  if (host === 'localhost' || host === '127.0.0.1') return true
  const parts = host.split('.').map(Number)
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false
  return parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168)
}

function parseMiniappBuildArgs(args) {
  const options = {
    apiBaseUrl: '', assetBaseUrl: '', ip: '', port: 3000, local: false,
    watch: false, typeCheck: false, lint: false, noMockLogin: false, noAllowLocal: false,
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    const valueOptions = {
      '--api-base-url': 'apiBaseUrl', '-ApiBaseUrl': 'apiBaseUrl', '--asset-base-url': 'assetBaseUrl',
      '-AssetBaseUrl': 'assetBaseUrl', '--ip': 'ip', '-IpAddress': 'ip', '--port': 'port', '-Port': 'port',
    }
    if (valueOptions[arg]) {
      const value = requireValue(args, index, arg)
      options[valueOptions[arg]] = valueOptions[arg] === 'port' ? parsePositiveInteger(value, arg) : value
      index += 1
    } else if (['--local', '-Local'].includes(arg)) options.local = true
    else if (['--watch', '-Watch'].includes(arg)) options.watch = true
    else if (['--type-check', '-TypeCheck'].includes(arg)) options.typeCheck = true
    else if (['--lint', '-Lint'].includes(arg)) options.lint = true
    else if (['--no-mock-login', '-NoMockLogin'].includes(arg)) options.noMockLogin = true
    else if (['--no-allow-local', '-NoAllowLocalApiBaseUrl'].includes(arg)) options.noAllowLocal = true
    else throw new CliError(`未知 miniapp build 参数：${arg}`, EXIT_USAGE)
  }
  if (options.local && options.apiBaseUrl) throw new CliError('--local 不能与 --api-base-url 同时使用。', EXIT_USAGE)
  if (!options.apiBaseUrl) {
    if (options.local || options.ip) {
      options.ip ||= getPreferredLanIp()
      options.apiBaseUrl = `http://${options.ip}:${options.port}/api/v1`
    } else options.apiBaseUrl = DEFAULT_API_BASE_URL
  }
  return options
}

function readPackageVersion(packageJsonPath) {
  try {
    const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
    if (typeof pkg.version === 'string' && pkg.version.trim()) return pkg.version.trim()
  } catch {
    // fall through
  }
  return ''
}

function miniappBuildEnvironment(options) {
  const local = isLocalApiBaseUrl(options.apiBaseUrl)
  const appVersion =
    process.env.TARO_APP_VERSION?.trim() ||
    readPackageVersion(join(frontendDir, 'package.json')) ||
    '0.0.0'
  return {
    ...process.env,
    TARO_APP_API_BASE_URL: options.apiBaseUrl,
    TARO_APP_ALLOW_LOCAL_API_BASE_URL: options.noAllowLocal || !local ? 'false' : 'true',
    TARO_APP_ENABLE_MOCK_LOGIN: options.noMockLogin || !local ? 'false' : 'true',
    TARO_APP_VERSION: appVersion,
    ...(options.assetBaseUrl ? { TARO_APP_ASSET_BASE_URL: options.assetBaseUrl.replace(/\/+$/, '') } : {}),
  }
}

function runMiniappBuildOptions(options) {
  const pnpm = requireExecutable('pnpm', 'CK_PNPM')
  const env = miniappBuildEnvironment(options)
  console.log('微信小程序构建')
  console.log(`  API 地址：${env.TARO_APP_API_BASE_URL}`)
  console.log(`  资源地址：${env.TARO_APP_ASSET_BASE_URL || ''}`)
  console.log(`  版本：${env.TARO_APP_VERSION}`)
  console.log(`  允许本地地址：${env.TARO_APP_ALLOW_LOCAL_API_BASE_URL}`)
  console.log(`  启用模拟登录：${env.TARO_APP_ENABLE_MOCK_LOGIN}`)
  if (options.typeCheck) runProcess(pnpm, ['--dir', 'frontend', 'typecheck'], { env })
  if (options.lint) runProcess(pnpm, ['--dir', 'frontend', 'lint'], { env })
  runProcess(pnpm, ['--dir', 'frontend', options.watch ? 'dev:weapp' : 'build:weapp'], { env })
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function listReleaseFiles(distPath) {
  const files = []
  function walk(directory) {
    for (const name of readdirSync(directory)) {
      const fullPath = join(directory, name)
      if (statSync(fullPath).isDirectory()) walk(fullPath)
      else if (/\.(js|json|wxml|wxss)$/.test(name)) files.push(fullPath)
    }
  }
  walk(distPath)
  return files
}

function checkReleaseDist(distPath) {
  const appJsonPath = join(distPath, 'app.json')
  if (!existsSync(appJsonPath)) throw new CliError(`小程序构建产物不存在：${appJsonPath}`)
  const appConfig = readJson(appJsonPath)
  const forbiddenApi = [
    /api\.example\.com/i, /localhost/i, /127\.0\.0\.1/,
    /10\.(?:\d{1,3}\.){2}\d{1,3}/,
    /172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}/,
    /192\.168\.\d{1,3}\.\d{1,3}/,
  ]
  const forbiddenMock = [/本地调试登录/, /local-dev-user-one/, /mockOpenid/, /TARO_APP_ENABLE_MOCK_LOGIN/]
  const apiHits = []
  const mockHits = []
  for (const file of listReleaseFiles(distPath)) {
    const content = readFileSync(file, 'utf8')
    if (forbiddenApi.some((pattern) => pattern.test(content))) apiHits.push(file)
    if (forbiddenMock.some((pattern) => pattern.test(content))) mockHits.push(file)
  }
  if (apiHits.length > 0) throw new CliError(`小程序产物包含本地或占位 API 地址：\n${apiHits.slice(0, 20).join('\n')}`)
  if (mockHits.length > 0) throw new CliError(`小程序产物包含模拟登录内容：\n${mockHits.slice(0, 20).join('\n')}`)

  if (resolve(distPath) === resolve(frontendDir, 'dist')) {
    const buildVersion = readPackageVersion(join(frontendDir, 'package.json'))
    if (!existsSync(releaseAnnouncementManifestPath)) {
      throw new CliError(`缺少版本公告清单：${relative(repoRoot, releaseAnnouncementManifestPath)}`)
    }
    const manifest = readJson(releaseAnnouncementManifestPath)
    if (manifest.version !== buildVersion) {
      throw new CliError(`版本公告清单版本 ${manifest.version || '未填写'} 与小程序构建版本 ${buildVersion || '未读取'} 不一致。`)
    }
    if (typeof manifest.title !== 'string' || !manifest.title.trim() ||
        typeof manifest.content !== 'string' || !manifest.content.trim()) {
      throw new CliError('版本公告清单必须包含非空 title 和 content。')
    }
    console.log(`[ok] 版本公告清单与小程序构建版本一致：v${buildVersion}。`)
  }

  if (appConfig.tabBar?.custom === true) {
    const required = ['index.json', 'index.js', 'index.wxml', 'index.wxss']
    const missing = required.filter((name) => !existsSync(join(distPath, 'custom-tab-bar', name)))
    if (missing.length > 0) throw new CliError(`自定义标签栏产物缺失：\n${missing.map((name) => `custom-tab-bar/${name}`).join('\n')}`)
    const config = readJson(join(distPath, 'custom-tab-bar', 'index.json'))
    if (config.component !== true) throw new CliError('custom-tab-bar/index.json 必须声明 { "component": true }。')
    console.log('[ok] 自定义标签栏产物完整。')
  }
  console.log('[ok] 小程序产物不含占位、本地或局域网 API 地址。')
  console.log('[ok] 小程序产物不含模拟登录内容。')
}

function parseMiniappCheckArgs(args) {
  let distPath = 'frontend/dist'
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (['--dist', '--dist-path', '-DistPath'].includes(arg)) {
      distPath = requireValue(args, index, arg)
      index += 1
    } else throw new CliError(`未知 miniapp check 参数：${arg}`, EXIT_USAGE)
  }
  return { distPath: resolvePath(distPath) }
}

function setEnvValue(path, name, value) {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split(/\r?\n/) : []
  const prefix = `${name}=`
  let replaced = false
  const next = lines.filter((line, index) => !(index === lines.length - 1 && line === '')).map((line) => {
    if (line.trimStart().startsWith(prefix)) {
      replaced = true
      return `${name}=${value}`
    }
    return line
  })
  if (!replaced) next.push(`${name}=${value}`)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${next.join('\n')}\n`, 'utf8')
}

function parseMiniappLocalArgs(args) {
  const options = {
    ip: '', port: 3000, frontendEnv: 'frontend/.env.development.local', backendEnv: 'backend/.env',
    ensureBackendMockLogin: false, build: false, smoke: false,
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    const valueMap = {
      '--ip': 'ip', '-IpAddress': 'ip', '--port': 'port', '-Port': 'port',
      '--frontend-env': 'frontendEnv', '-FrontendEnvPath': 'frontendEnv',
      '--backend-env': 'backendEnv', '-BackendEnvPath': 'backendEnv',
    }
    if (valueMap[arg]) {
      const value = requireValue(args, index, arg)
      options[valueMap[arg]] = valueMap[arg] === 'port' ? parsePositiveInteger(value, arg) : value
      index += 1
    } else if (['--ensure-backend-mock-login', '-EnsureBackendMockLogin'].includes(arg)) options.ensureBackendMockLogin = true
    else if (['--build', '-BuildFrontend'].includes(arg)) options.build = true
    else if (['--smoke', '-RunSmoke'].includes(arg)) options.smoke = true
    else throw new CliError(`未知 miniapp local 参数：${arg}`, EXIT_USAGE)
  }
  options.ip ||= getPreferredLanIp()
  options.frontendEnv = resolvePath(options.frontendEnv)
  options.backendEnv = resolvePath(options.backendEnv)
  return options
}

async function runMiniappLocal(args) {
  const options = parseMiniappLocalArgs(args)
  const apiBaseUrl = `http://${options.ip}:${options.port}/api/v1`
  mkdirSync(dirname(options.frontendEnv), { recursive: true })
  writeFileSync(options.frontendEnv, [
    '# Generated by scripts/ck.mjs miniapp local',
    '# This file is intentionally ignored by git.',
    `TARO_APP_API_BASE_URL=${apiBaseUrl}`,
    'TARO_APP_ALLOW_LOCAL_API_BASE_URL=true',
    'TARO_APP_ENABLE_MOCK_LOGIN=true',
    '',
  ].join('\n'), 'utf8')

  if (options.ensureBackendMockLogin) setEnvValue(options.backendEnv, 'AUTH_MOCK_LOGIN_ENABLED', 'true')
  else if (existsSync(options.backendEnv) && !/^\s*AUTH_MOCK_LOGIN_ENABLED=true\s*$/m.test(readFileSync(options.backendEnv, 'utf8'))) {
    console.warn('警告：backend/.env 未启用 AUTH_MOCK_LOGIN_ENABLED=true。')
  }

  console.log(`局域网地址：${options.ip}`)
  console.log(`小程序 API：${apiBaseUrl}`)
  console.log(`前端环境文件：${relative(repoRoot, options.frontendEnv)}`)

  if (options.smoke) {
    for (const [label, url, request] of [
      ['localhost health', `http://127.0.0.1:${options.port}/api/v1/health`, {}],
      ['LAN health', `${apiBaseUrl}/health`, {}],
      ['LAN mock login', `${apiBaseUrl}/auth/wechat-login`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mockOpenid: 'local-dev-user-one', nickname: 'Local User' }),
      }],
    ]) {
      const status = await fetchStatus(url, { ...request, timeout: 5000 })
      console.log(`${status >= 200 && status < 300 ? '[ok]' : '[failed]'} ${label}：HTTP ${status}`)
    }
  }
  if (options.build) {
    runMiniappBuildOptions(parseMiniappBuildArgs(['--api-base-url', apiBaseUrl]))
  }
}

function parseUploadArgs(args) {
  const options = {
    version: process.env.WECHAT_MP_VERSION || '', desc: process.env.WECHAT_MP_DESC || '', preview: false,
    build: false, check: false, checkOnly: false, appid: process.env.WECHAT_MP_APPID || '',
    privateKeyPath: process.env.WECHAT_MP_PRIVATE_KEY_PATH || '.runtime/wechat/upload-private.key',
    projectPath: process.env.WECHAT_MP_PROJECT_PATH || 'frontend',
    qrcodePath: '.runtime/wechat/preview-qrcode.jpg', robot: 1,
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    const valueMap = {
      '--version': 'version', '-v': 'version', '--desc': 'desc', '-d': 'desc', '--appid': 'appid',
      '--private-key': 'privateKeyPath', '--project-path': 'projectPath', '--qrcode-path': 'qrcodePath', '--robot': 'robot',
    }
    if (valueMap[arg]) {
      const value = requireValue(args, index, arg)
      options[valueMap[arg]] = valueMap[arg] === 'robot' ? parsePositiveInteger(value, arg) : value
      index += 1
    } else if (arg === '--preview') options.preview = true
    else if (arg === '--build') options.build = true
    else if (arg === '--check') options.check = true
    else if (arg === '--check-only') options.checkOnly = true
    else throw new CliError(`未知 miniapp upload 参数：${arg}`, EXIT_USAGE)
  }
  options.privateKeyPath = resolvePath(options.privateKeyPath)
  options.projectPath = resolvePath(options.projectPath)
  options.qrcodePath = resolvePath(options.qrcodePath)
  return options
}

function getProjectDistPath(projectPath) {
  const configPath = join(projectPath, 'project.config.json')
  if (!existsSync(configPath)) throw new CliError(`project.config.json 不存在：${configPath}`)
  const config = readJson(configPath)
  return config.miniprogramRoot ? resolve(projectPath, config.miniprogramRoot) : projectPath
}

function readProjectAppId(projectPath) {
  const config = readJson(join(projectPath, 'project.config.json'))
  if (!config.appid || typeof config.appid !== 'string') throw new CliError('project.config.json 缺少 appid。')
  return config.appid
}

function defaultUploadVersion() {
  const fromPackage = readPackageVersion(join(frontendDir, 'package.json'))
  if (fromPackage) return fromPackage
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}.${pad(now.getHours())}${pad(now.getMinutes())}`
}

function loadMiniprogramCi() {
  const require = createRequire(join(frontendDir, 'package.json'))
  try {
    return require('miniprogram-ci')
  } catch {
    throw new CliError('未安装 miniprogram-ci，请在 frontend 中安装依赖。')
  }
}

/**
 * Builds the production bundle locally, ships only the artifacts to yueya, and uploads
 * from there. The home broadband IPv4 is a dynamic China Mobile address that drops out of
 * the WeChat CI allow-list whenever the line re-dials; yueya's IP is static.
 */
async function runMiniappRelease(args) {
  const options = parseUploadArgs(args.filter(arg => !['--build', '--check'].includes(arg)))
  const sshHost = process.env.YUEYA_SSH_HOST || 'yueya'
  const remoteDir = process.env.YUEYA_MINIAPP_DIR || '~/miniapp-upload'
  const remoteShell = process.env.YUEYA_MINIAPP_SHELL || 'node:22-bookworm-slim'
  const version = options.version || readPackageVersion(join(frontendDir, 'package.json'))
  if (!version) throw new CliError('无法确定上传版本，请传 --version。', EXIT_USAGE)

  console.log('小程序发布（经 yueya 固定出口）')
  console.log(`  版本：${version}`)
  console.log(`  远端：${sshHost}:${remoteDir}`)

  runMiniappBuildOptions({
    typeCheck: false,
    lint: false,
    watch: false,
    apiBaseUrl: DEFAULT_API_BASE_URL,
    assetBaseUrl: process.env.TARO_APP_ASSET_BASE_URL || 'https://assets.your-domain.example/couple-meal'
  })

  const distPath = join(frontendDir, 'dist')
  checkReleaseDist(distPath)

  const archive = join(runtimeDir, 'miniapp-release.tgz')
  mkdirSync(runtimeDir, { recursive: true })
  runProcess('tar', ['-czf', archive, '-C', frontendDir, 'dist', 'project.config.json'])

  runProcess('ssh', [sshHost, `mkdir -p ${remoteDir}`])
  runProcess('scp', ['-q', archive, `${sshHost}:${remoteDir}/miniapp-release.tgz`])
  runProcess('scp', ['-q', options.privateKeyPath, `${sshHost}:${remoteDir}/upload-private.key`])
  runProcess('scp', ['-q', join(repoRoot, 'scripts', 'deploy', 'miniapp-upload.mjs'), `${sshHost}:${remoteDir}/upload.mjs`])

  const desc = options.desc || `upload ${version}`
  const remoteHome = remoteDir.startsWith('~/') ? `$HOME/${remoteDir.slice(2)}` : remoteDir
  const remoteCommand = [
    `cd ${remoteHome}`,
    'rm -rf dist project.config.json',
    'tar -xzf miniapp-release.tgz',
    'chmod 600 upload-private.key',
    // node_modules lives outside the upload dir so it survives artifact refreshes.
    `docker run --rm -v ${remoteHome}:/work -v ${remoteHome}/../miniapp-ci/node_modules:/work/node_modules -w /work ${remoteShell} node upload.mjs --version ${shellQuote(version)} --desc ${shellQuote(desc)}`
  ].join(' && ')

  runProcess('ssh', [sshHost, remoteCommand])
  rmSync(archive, { force: true })
  console.log(`小程序版本 ${version} 已通过 yueya 上传。`)
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

async function runMiniappUpload(args) {
  const options = parseUploadArgs(args)
  if (options.build) runMiniappBuildOptions(parseMiniappBuildArgs([]))
  const distPath = getProjectDistPath(options.projectPath)
  if (options.checkOnly) {
    checkReleaseDist(distPath)
    console.log('[check-only] 完成')
    return
  }
  if (!existsSync(options.privateKeyPath)) throw new CliError(`微信上传私钥不存在：${options.privateKeyPath}`)
  if (options.robot < 1 || options.robot > 30) throw new CliError('--robot 必须在 1 到 30 之间。', EXIT_USAGE)
  if (!options.preview || options.check) checkReleaseDist(distPath)

  if (typeof dns.setDefaultResultOrder === 'function') dns.setDefaultResultOrder('ipv4first')
  if (process.env.WECHAT_MP_KEEP_PROXY !== '1') {
    for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) delete process.env[key]
    process.env.NO_PROXY = [process.env.NO_PROXY, 'servicewechat.com', '.servicewechat.com', 'weixin.qq.com', '.weixin.qq.com'].filter(Boolean).join(',')
  }

  const ci = loadMiniprogramCi()
  const appid = options.appid || readProjectAppId(options.projectPath)
  const project = new ci.Project({
    appid,
    type: 'miniProgram',
    projectPath: options.projectPath,
    privateKeyPath: options.privateKeyPath,
    ignores: ['node_modules/**/*', '**/node_modules/**/*', '.git/**/*', 'src/**/*', 'config/**/*', 'types/**/*', '**/*.map', '**/.DS_Store'],
  })
  const setting = {
    es6: false, es7: false, minify: false, codeProtect: false, minifyJS: false,
    minifyWXML: false, minifyWXSS: false, autoPrefixWXSS: false,
  }
  const version = options.version || defaultUploadVersion()
  const desc = options.desc || (options.preview ? `preview ${new Date().toISOString()}` : `upload ${version}`)
  if (options.preview) {
    mkdirSync(dirname(options.qrcodePath), { recursive: true })
    const result = await ci.preview({
      project, desc, setting, robot: options.robot, qrcodeFormat: 'image',
      qrcodeOutputDest: options.qrcodePath, onProgressUpdate: console.log,
    })
    if (result) console.log(JSON.stringify(result, null, 2))
    console.log(`预览二维码：${options.qrcodePath}`)
    return
  }
  const result = await ci.upload({ project, version, desc, setting, robot: options.robot, onProgressUpdate: console.log })
  if (result) console.log(JSON.stringify(result, null, 2))
  console.log(`小程序版本 ${version} 上传完成。`)
}

function parseSmokeArgs(args, requireToken = true) {
  const options = {
    apiBaseUrl: process.env.API_BASE_URL || 'http://127.0.0.1:3001/api/v1',
    accessToken: process.env.ACCESS_TOKEN || '',
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--api-base-url') {
      options.apiBaseUrl = requireValue(args, index, arg)
      index += 1
    } else if (arg === '--access-token') {
      options.accessToken = requireValue(args, index, arg)
      index += 1
    } else throw new CliError(`未知 api smoke 参数：${arg}`, EXIT_USAGE)
  }
  if (requireToken && !options.accessToken) throw new CliError('ACCESS_TOKEN 未配置。', EXIT_USAGE)
  return options
}

async function runApiSmoke(args) {
  const options = parseSmokeArgs(args)
  const checks = [
    ['/journal/events?limit=1', 'timeline'], ['/journal/weekly/current-preview', 'weekly preview'],
    ['/journal/weekly?limit=1', 'weekly history'], ['/journal/wishes', 'date wishes'],
    ['/journal/anniversaries', 'anniversaries'], ['/journal/anniversaries/subscription/config', 'anniversary subscription config'],
    ['/journal/anniversaries/notifications/in-app', 'in-app notifications'], ['/journal/notes', 'couple notes'],
    ['/journal/memory-exports', 'memory exports'],
  ]
  for (const [path, label] of checks) {
    const status = await fetchStatus(`${options.apiBaseUrl.replace(/\/+$/, '')}${path}`, {
      headers: { authorization: `Bearer ${options.accessToken}` }, timeout: 10000,
    })
    if (status !== 200) throw new CliError(`FAIL ${label}: HTTP ${status}`)
    console.log(`PASS ${label}`)
  }
}

const ANALYZE_KIB = 1024
const ANALYZE_MIB = 1024 * ANALYZE_KIB
const ANALYZE_DEFAULT_LARGEST_COUNT = 10
const ANALYZE_NUMBER_FORMATTER = new Intl.NumberFormat('en-US')

function parseMiniappAnalyzeArgs(args) {
  const options = {
    distPath: resolve(repoRoot, 'frontend/dist'),
    largestCount: ANALYZE_DEFAULT_LARGEST_COUNT,
    mainLimitMib: 2,
    subpackageLimitMib: 2,
    totalLimitMib: 20,
    taskTargets: false,
    baselineBytes: 1_657_907,
    taskMainTargetMib: 1.4,
    minReductionKib: 300,
  }
  let positionalDistPath = ''

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    switch (arg) {
      case '--task-targets':
        options.taskTargets = true
        break
      case '--dist':
        options.distPath = resolvePath(args[i + 1])
        i += 1
        break
      case '--largest':
        options.largestCount = parsePositiveInteger(args[i + 1], arg)
        i += 1
        break
      case '--main-limit-mib':
        options.mainLimitMib = Number(args[i + 1])
        i += 1
        break
      case '--subpackage-limit-mib':
        options.subpackageLimitMib = Number(args[i + 1])
        i += 1
        break
      case '--total-limit-mib':
        options.totalLimitMib = Number(args[i + 1])
        i += 1
        break
      case '--baseline-bytes':
        options.baselineBytes = parsePositiveInteger(args[i + 1], arg)
        i += 1
        break
      case '--task-main-target-mib':
        options.taskMainTargetMib = Number(args[i + 1])
        i += 1
        break
      case '--min-reduction-kib':
        options.minReductionKib = Number(args[i + 1])
        i += 1
        break
      default:
        if (arg.startsWith('-')) throw new CliError(`未知参数：${arg}`, EXIT_USAGE)
        if (positionalDistPath) throw new CliError(`多余的位置参数：${arg}`, EXIT_USAGE)
        positionalDistPath = arg
    }
  }

  if (positionalDistPath) options.distPath = resolvePath(positionalDistPath)
  return options
}

function analyzeReadJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'))
  } catch (error) {
    throw new CliError(`无法解析 JSON ${filePath}：${error.message}`)
  }
}

function analyzeNormalizeSubpackageRoot(value, index) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new CliError(`分包索引 ${index} 的 root 必须是非空字符串`)
  }
  const normalized = value.trim().replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '')
  const segments = normalized.split('/')
  if (normalized === '' || normalized.startsWith('/') || segments.some((s) => s === '' || s === '.' || s === '..')) {
    throw new CliError(`分包索引 ${index} 的 root 无效：${JSON.stringify(value)}`)
  }
  return normalized
}

function analyzeLoadSubpackageRoots(appConfig, distPath) {
  const camelCase = appConfig.subPackages
  const lowerCase = appConfig.subpackages
  if (camelCase !== undefined && lowerCase !== undefined) {
    throw new CliError('app.json 不能同时定义 subPackages 和 subpackages')
  }
  const configured = camelCase ?? lowerCase ?? []
  if (!Array.isArray(configured)) throw new CliError('app.json subPackages/subpackages 必须是数组')

  const roots = configured.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new CliError(`分包索引 ${index} 必须是对象`)
    }
    return analyzeNormalizeSubpackageRoot(entry.root, index)
  })

  for (let i = 0; i < roots.length; i += 1) {
    for (let j = i + 1; j < roots.length; j += 1) {
      const left = roots[i]; const right = roots[j]
      if (left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`)) {
        throw new CliError(`分包 root 重叠：${left}, ${right}`)
      }
    }
  }

  for (const root of roots) {
    const rootPath = resolve(distPath, ...root.split('/'))
    if (!existsSync(rootPath) || !statSync(rootPath).isDirectory()) {
      throw new CliError(`分包 root 目录不存在：${rootPath}`)
    }
  }
  return roots
}

function analyzeListFiles(distPath) {
  const files = []
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = resolve(directory, entry.name)
      if (entry.isDirectory()) { walk(fullPath); continue }
      const stats = statSync(fullPath)
      files.push({ path: relative(distPath, fullPath).replaceAll('\\', '/'), bytes: stats.size })
    }
  }
  walk(distPath)
  return files
}

function analyzeClassifyFiles(files, roots) {
  const packages = [
    { key: 'main', label: '主包', root: '', files: [], bytes: 0 },
    ...roots.map((root) => ({ key: `subpackage:${root}`, label: `分包 ${root}`, root, files: [], bytes: 0 })),
  ]
  const mainPackage = packages[0]
  const subpackages = packages.slice(1)
  for (const file of files) {
    const target = subpackages.find(({ root }) => file.path.startsWith(`${root}/`)) ?? mainPackage
    target.files.push(file); target.bytes += file.bytes
  }
  return packages
}

function analyzeFormatBytes(bytes) {
  return `${ANALYZE_NUMBER_FORMATTER.format(bytes)} B | ${(bytes / ANALYZE_KIB).toFixed(2)} KiB | ${(bytes / ANALYZE_MIB).toFixed(3)} MiB`
}

function analyzePrintReport(distPath, packages, totalBytes, largestCount) {
  console.log('=== 微信小程序包体积分析 ===')
  console.log(`产物目录：${distPath}\n`)
  for (const pkg of packages) {
    console.log(`${pkg.label}：${analyzeFormatBytes(pkg.bytes)} | ${pkg.files.length} 个文件`)
  }
  console.log(`总计：${analyzeFormatBytes(totalBytes)} | ${packages.reduce((s, p) => s + p.files.length, 0)} 个文件\n`)

  for (const pkg of packages) {
    const largest = [...pkg.files].sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path)).slice(0, largestCount)
    console.log(`${pkg.label} 中最大的文件：`)
    if (largest.length === 0) { console.log('  (无)\n'); continue }
    for (const f of largest) console.log(`  ${analyzeFormatBytes(f.bytes)} | ${f.path}`)
    console.log()
  }
}

function analyzeEvaluateGate(label, actualBytes, limitBytes, comparison) {
  const passed = comparison === 'lt' ? actualBytes < limitBytes : actualBytes <= limitBytes
  const operator = comparison === 'lt' ? '<' : '<='
  console.log(`[${passed ? '通过' : '失败'}] ${label}：${analyzeFormatBytes(actualBytes)} ${operator} ${analyzeFormatBytes(limitBytes)}`)
  return passed
}

function analyzeRunGates(packages, totalBytes, options) {
  const mainPackage = packages[0]
  const subpackages = packages.slice(1)
  let passed = true

  console.log('体积检查：')
  passed = analyzeEvaluateGate('主包平台限制', mainPackage.bytes, options.mainLimitMib * ANALYZE_MIB, 'lte') && passed
  for (const pkg of subpackages) {
    passed = analyzeEvaluateGate(`${pkg.label} 平台限制`, pkg.bytes, options.subpackageLimitMib * ANALYZE_MIB, 'lte') && passed
  }
  passed = analyzeEvaluateGate('总量项目限制', totalBytes, options.totalLimitMib * ANALYZE_MIB, 'lte') && passed

  if (options.taskTargets) {
    console.log('\n任务级目标：')
    passed = analyzeEvaluateGate('主包优化目标', mainPackage.bytes, options.taskMainTargetMib * ANALYZE_MIB, 'lt') && passed
    const reductionBytes = options.baselineBytes - mainPackage.bytes
    const reductionPassed = reductionBytes >= options.minReductionKib * ANALYZE_KIB
    console.log(`[${reductionPassed ? '通过' : '失败'}] 主包体积缩减：` +
      `${analyzeFormatBytes(reductionBytes)} >= ${analyzeFormatBytes(options.minReductionKib * ANALYZE_KIB)} ` +
      `(基线 ${ANALYZE_NUMBER_FORMATTER.format(options.baselineBytes)} B)`)
    passed = reductionPassed && passed
  }
  return passed
}

async function runMiniappAnalyze(args) {
  const options = parseMiniappAnalyzeArgs(args)
  if (!existsSync(options.distPath) || !statSync(options.distPath).isDirectory()) {
    throw new CliError(`小程序产物目录不存在：${options.distPath}`)
  }
  const appJsonPath = resolve(options.distPath, 'app.json')
  if (!existsSync(appJsonPath)) throw new CliError(`未找到 app.json：${appJsonPath}`)

  const appConfig = analyzeReadJson(appJsonPath)
  const roots = analyzeLoadSubpackageRoots(appConfig, options.distPath)
  const files = analyzeListFiles(options.distPath)
  const packages = analyzeClassifyFiles(files, roots)
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0)

  analyzePrintReport(options.distPath, packages, totalBytes, options.largestCount)
  if (!analyzeRunGates(packages, totalBytes, options)) process.exitCode = 1
}

async function runThemeAction(action, args = []) {
  switch (action) {
    case 'generate-sakura': return await generateSakuraAssets()
    case 'optimize-icons': return await optimizeWarmCreamIcons()
    case 'process-boards': return await processHealthCycleBoards()
    case 'chroma-init': {
      const options = parseChromaCliArgs(args)
      if (!options.theme) throw new CliError('theme chroma-init 必须提供 --theme <主题名>。', EXIT_USAGE)
      const result = initThemeChromaWorkspace(options)
      console.log(
        `已初始化主题 ${result.theme} 工作目录：${relative(repoRoot, result.workDir)}（${result.boardCount} 组四宫格 / ${result.iconCount} 张图标）`,
      )
      console.log(`清单路径：${relative(repoRoot, result.manifestPath)}`)
      return result
    }
    case 'chroma-build': {
      const options = parseChromaCliArgs(args)
      if (!options.theme && !options.workDir && !options.manifest) {
        throw new CliError('theme chroma-build 需提供 --theme <主题名> 或 --work-dir / --manifest。', EXIT_USAGE)
      }
      const report = await runChromaWorkflow(options)
      console.log(
        `主题 ${report.theme} 抠图完成：处理 ${report.processedEntries} 项，产出 ${report.processedAssets} 张透明 PNG（告警 ${report.warningCount} 条）`,
      )
      if (report.runtime) {
        console.log(
          `运行时压缩完成：${report.runtime.count} 张 → ${report.runtime.totalKiB} KiB (${report.runtime.dir})`,
        )
      }
      if (report.warnings.length > 0) {
        for (const warning of report.warnings) console.warn(`  [warn] ${warning}`)
      }
      return report
    }
    default: throw new CliError(`未知主题动作：${action}`)
  }
}

function buildDryRunPlan(command, args) {
  const docker = getExecutable('docker', 'CK_DOCKER')
  const pnpm = getExecutable('pnpm', 'CK_PNPM')
  if (command.group === 'backend' && command.action === 'dev') {
    const options = parseBackendDevArgs(args)
    return [
      formatCommand(docker, ['compose', 'up', '-d', 'postgres', 'minio']),
      ...(options.skipMigrate ? [] : [formatCommand(pnpm, ['--dir', 'backend', 'prisma:migrate:deploy'])]),
      `${process.execPath} -r dotenv/config <nest-cli> start --watch (PORT=${options.port})`,
    ]
  }
  if (command.group === 'yueya' && command.action === 'release') {
    return buildYueyaReleasePlan(parseYueyaReleaseArgs(args))
  }
  if (command.group === 'yueya' && command.action === 'status') {
    if (args.length > 0) throw new CliError('yueya status 不接受额外参数。', EXIT_USAGE)
    return [`请求 ${YUEYA_PUBLIC_API_HEALTH}`]
  }
  if (['backend', 'stack'].includes(command.group)) {
    if (args.length > 0) throw new CliError(`${command.group} ${command.action} 不接受额外参数。`, EXIT_USAGE)
    const action = command.group === 'stack' ? command.action : command.group
    return [`内置 Docker Compose 部署流程：${action}`, formatCommand(docker, [...composeBaseArgs(), 'up/build/run', '<services>'])]
  }
  if (command.group === 'miniapp' && command.action === 'build') {
    const options = parseMiniappBuildArgs(args)
    return [
      `TARO_APP_API_BASE_URL=${options.apiBaseUrl}`,
      ...(options.typeCheck ? [formatCommand(pnpm, ['--dir', 'frontend', 'typecheck'])] : []),
      ...(options.lint ? [formatCommand(pnpm, ['--dir', 'frontend', 'lint'])] : []),
      formatCommand(pnpm, ['--dir', 'frontend', options.watch ? 'dev:weapp' : 'build:weapp']),
    ]
  }
  if (command.group === 'miniapp' && command.action === 'local') {
    const options = parseMiniappLocalArgs(args)
    return [
      `写入 ${relative(repoRoot, options.frontendEnv)}`,
      ...(options.ensureBackendMockLogin ? [`更新 ${relative(repoRoot, options.backendEnv)}：AUTH_MOCK_LOGIN_ENABLED=true`] : []),
      ...(options.smoke ? ['执行 localhost、局域网健康与模拟登录检查'] : []),
      ...(options.build ? [formatCommand(pnpm, ['--dir', 'frontend', 'build:weapp'])] : []),
    ]
  }
  if (command.group === 'miniapp' && command.action === 'check') {
    return [`检查 ${relative(repoRoot, parseMiniappCheckArgs(args).distPath)}`]
  }
  if (command.group === 'miniapp' && command.action === 'release') {
    return ['构建生产产物', '传到 yueya', '在 yueya（固定 IP）调用 miniprogram-ci 上传']
  }
  if (command.group === 'miniapp' && command.action === 'upload') {
    const options = parseUploadArgs(args)
    return [options.checkOnly ? '仅执行本地发布检查' : options.preview ? '调用 miniprogram-ci 生成预览二维码' : '调用 miniprogram-ci 正式上传']
  }
  if (command.group === 'miniapp' && command.action === 'analyze') {
    const options = parseMiniappAnalyzeArgs(args)
    return [`分析 ${relative(repoRoot, options.distPath)} 的小程序包体积`]
  }
  if (command.group === 'theme') {
    if (command.action === 'chroma-init') {
      const options = parseChromaCliArgs(args)
      const themeName = options.theme || '<theme>'
      return [
        `创建 source/${themeName}/ 目录结构与 theme-assets.manifest.json（24 组 / 96 张模板）`,
      ]
    }
    if (command.action === 'chroma-build') {
      const options = parseChromaCliArgs(args)
      const themeName = options.theme || options.workDir || '<theme>'
      return [
        `读取 ${themeName} 清单执行软边绿幕抠图与像素验收`,
        ...(options.skipPreviews ? [] : ['生成棋盘格 / 深色底 / 暖白纸面三底色预览图']),
        ...(options.runtime ? [`按分类缩放并经 pngquant 压缩输出到 frontend/src/assets/theme/${options.theme || '<theme>'}/icons`] : []),
      ]
    }
    const descriptions = {
      'generate-sakura': '从 source/new/icons 生成樱花主题图标、映射常量并校验覆盖率',
      'optimize-icons': '从 source/warm-cream/icons 缩放 512px 主图标并执行 pngquant 压缩',
      'process-boards': '从 source/new/health-cycle-boards 合成看板切出透明图标',
    }
    return [descriptions[command.action] || `主题命令：${command.action}`]
  }
  const options = parseSmokeArgs(args, false)
  return [`对 ${options.apiBaseUrl} 执行 9 项只读 GET 检查`]
}

function printDryRun(command, args) {
  console.log(`操作：${command.title}`)
  console.log(`风险：${getEffectiveRisk(command, args)}`)
  console.log(`实现：scripts/ck.mjs 内置，不调用其他仓库脚本`)
  console.log('计划：')
  for (const step of buildDryRunPlan(command, args)) console.log(`  - ${step}`)
}

async function executeCommand(command, args) {
  if (command.group === 'backend' && command.action === 'dev') return runBackendDev(args)
  if (command.group === 'backend' && command.action === 'deploy') return runDeployAction('backend')
  if (command.group === 'stack') return runDeployAction(command.action === 'infra' ? 'infra' : 'all')
  if (command.group === 'yueya' && command.action === 'release') return runYueyaRelease(args)
  if (command.group === 'yueya' && command.action === 'status') return runYueyaStatus(args)
  if (command.group === 'miniapp' && command.action === 'build') return runMiniappBuildOptions(parseMiniappBuildArgs(args))
  if (command.group === 'miniapp' && command.action === 'local') return runMiniappLocal(args)
  if (command.group === 'miniapp' && command.action === 'check') return checkReleaseDist(parseMiniappCheckArgs(args).distPath)
  if (command.group === 'miniapp' && command.action === 'upload') return runMiniappUpload(args)
  if (command.group === 'miniapp' && command.action === 'release') return runMiniappRelease(args)
  if (command.group === 'miniapp' && command.action === 'analyze') return runMiniappAnalyze(args)
  if (command.group === 'theme') return runThemeAction(command.action, args)
  return runApiSmoke(args)
}

async function main(args) {
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    printGeneralHelp()
    return 0
  }
  if (args[0] === 'list') {
    printCommandList(args[1])
    return 0
  }
  if (args[0] === 'help') {
    if (!args[1]) printGeneralHelp()
    else if (!args[2]) printCommandList(args[1])
    else {
      const command = findCommand(args[1], args[2])
      if (!command) throw new CliError(`未知命令：${args[1]} ${args[2]}`, EXIT_USAGE)
      printCommandHelp(command)
    }
    return 0
  }

  const [group, action, ...tail] = args
  if (!action) throw new CliError(`命令组 ${group} 缺少动作。`, EXIT_USAGE)
  const command = findCommand(group, action)
  if (!command) throw new CliError(`未知命令：${group} ${action}`, EXIT_USAGE)
  if (hasEntryHelp(tail)) {
    printCommandHelp(command)
    return 0
  }

  const { forwarded, yes, dryRun } = parseEntryArgs(tail)
  if (dryRun) {
    printDryRun(command, forwarded)
    return 0
  }
  if (needsConfirmation(command, forwarded) && !yes) await confirmDangerousOperation(command)
  await executeCommand(command, forwarded)
  return 0
}

try {
  process.exitCode = await main(process.argv.slice(2))
} catch (error) {
  if (error instanceof CliError) {
    console.error(`错误：${error.message}`)
    process.exitCode = error.exitCode
  } else {
    console.error(`错误：${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
