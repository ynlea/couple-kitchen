import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface AppVersionInfo {
  version: string
  gitSha?: string
  builtAt?: string
}

function readPackageVersion (): string {
  try {
    const raw = readFileSync(join(process.cwd(), 'package.json'), 'utf8')
    const pkg = JSON.parse(raw) as { version?: string }
    if (typeof pkg.version === 'string' && pkg.version.trim()) {
      return pkg.version.trim()
    }
  } catch {
    // fall through
  }
  return '0.0.0'
}

function optionalEnv (name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value || undefined
}

let cached: AppVersionInfo | null = null

export function resolveAppVersionInfo (): AppVersionInfo {
  if (cached) return cached

  const version = optionalEnv('APP_VERSION') || readPackageVersion()
  const gitSha = optionalEnv('APP_GIT_SHA')
  const builtAt = optionalEnv('APP_BUILT_AT')

  cached = {
    version,
    ...(gitSha ? { gitSha } : {}),
    ...(builtAt ? { builtAt } : {})
  }
  return cached
}

/** test-only */
export function resetAppVersionCache (): void {
  cached = null
}
