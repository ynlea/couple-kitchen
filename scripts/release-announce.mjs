#!/usr/bin/env node
// 版本公告发布脚本：读取 docs/release-announcement.json，登录生产管理端，
// 创建并发布公告。同版本已有公告时按状态幂等处理。
//
// 用法：
//   node scripts/release-announce.mjs [--dry-run] [--api-base <url>] [--manifest <path>]
//
// 凭据（二选一，优先环境变量）：
//   环境变量 RELEASE_ADMIN_EMAIL / RELEASE_ADMIN_PASSWORD
//   或 .runtime/release-admin.env 文件（gitignored）：
//     RELEASE_ADMIN_EMAIL=xxx
//     RELEASE_ADMIN_PASSWORD=xxx

import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = join(fileURLToPath(import.meta.url), '..', '..')
const defaultManifestPath = join(repoRoot, 'docs', 'release-announcement.json')
const credentialsEnvPath = join(repoRoot, '.runtime', 'release-admin.env')
const defaultApiBase = process.env.CK_API_BASE_URL || 'https://api.your-domain.example/api/v1'

function parseArgs (argv) {
  const options = { dryRun: false, apiBase: defaultApiBase, manifestPath: defaultManifestPath }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--api-base') options.apiBase = argv[++index]
    else if (arg === '--manifest') options.manifestPath = argv[++index]
    else throw new Error(`未知参数：${arg}`)
  }
  return options
}

function loadCredentials () {
  if (process.env.RELEASE_ADMIN_EMAIL && process.env.RELEASE_ADMIN_PASSWORD) {
    return { email: process.env.RELEASE_ADMIN_EMAIL, password: process.env.RELEASE_ADMIN_PASSWORD }
  }
  if (!existsSync(credentialsEnvPath)) {
    throw new Error(`缺少管理员凭据：请设置 RELEASE_ADMIN_EMAIL / RELEASE_ADMIN_PASSWORD，或创建 ${relative(repoRoot, credentialsEnvPath)}`)
  }
  const content = readFileSync(credentialsEnvPath, 'utf8')
  const values = new Map(content.split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const eq = line.indexOf('=')
      return [line.slice(0, eq).trim(), line.slice(eq + 1).trim()]
    }))
  const email = values.get('RELEASE_ADMIN_EMAIL')
  const password = values.get('RELEASE_ADMIN_PASSWORD')
  if (!email || !password) throw new Error(`${relative(repoRoot, credentialsEnvPath)} 缺少 RELEASE_ADMIN_EMAIL / RELEASE_ADMIN_PASSWORD`)
  return { email, password }
}

async function apiRequest (apiBase, path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${apiBase.replace(/\/$/, '')}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = data && typeof data.message === 'string'
      ? data.message
      : Array.isArray(data?.message) ? data.message.join(', ') : `HTTP ${response.status}`
    throw new Error(`${method} ${path} 失败：${message}`)
  }
  return data
}

async function main () {
  const options = parseArgs(process.argv.slice(2))
  const manifest = JSON.parse(readFileSync(options.manifestPath, 'utf8'))
  if (!manifest.version || !manifest.title || !manifest.content) {
    throw new Error('公告清单必须包含非空 version / title / content')
  }

  console.log(`公告清单：v${manifest.version} ${manifest.title}`)

  if (options.dryRun) {
    console.log('[dry-run] 不登录、不发布。内容预览：')
    console.log(manifest.content)
    return
  }

  const { email, password } = loadCredentials()
  const session = await apiRequest(options.apiBase, '/admin/auth/email-login', {
    method: 'POST',
    body: { email, password }
  })
  console.log('[ok] 管理员登录成功')

  const list = await apiRequest(options.apiBase, '/admin/platform/announcements?limit=50', {
    token: session.accessToken
  })
  const existing = (list.items ?? []).find(item => item.version === manifest.version)

  if (existing?.status === 'published') {
    console.log(`[skip] v${manifest.version} 已处于已发布状态（id=${existing.id}），无需操作`)
    return
  }

  let announcementId = existing?.id
  if (announcementId) {
    console.log(`[ok] 找到 v${manifest.version} 草稿公告（id=${announcementId}），直接发布`)
  } else {
    const created = await apiRequest(options.apiBase, '/admin/platform/announcements', {
      method: 'POST',
      token: session.accessToken,
      body: { version: manifest.version, title: manifest.title, content: manifest.content }
    })
    announcementId = created.id
    console.log(`[ok] 公告已创建（id=${announcementId}）`)
  }

  // 同版本旧公告若仍在线会阻止发布，先撤回再发布新公告。
  for (const item of list.items ?? []) {
    if (item.id !== announcementId && item.version === manifest.version && item.status === 'published') {
      await apiRequest(options.apiBase, `/admin/platform/announcements/${item.id}/withdraw`, {
        method: 'POST',
        token: session.accessToken
      })
      console.log(`[ok] 已撤回同版本旧公告（id=${item.id}）`)
    }
  }

  await apiRequest(options.apiBase, `/admin/platform/announcements/${announcementId}/publish`, {
    method: 'POST',
    token: session.accessToken
  })
  console.log(`✅ v${manifest.version} 公告已发布`)
}

main().catch((error) => {
  console.error(`错误：${error.message}`)
  process.exit(1)
})
