import type { ThemePack } from './types'

export const THEME_PACK_MANIFEST_SCHEMA_VERSION = 1

export interface ThemePackManifestFile {
  path: string
  size: number
  sha1: string
}

export interface ThemePackManifest {
  schemaVersion: typeof THEME_PACK_MANIFEST_SCHEMA_VERSION
  theme: string
  version: string
  files: ThemePackManifestFile[]
}

function isRecord (value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function getThemeAssetFileName (themePath: string): string {
  const fileName = themePath.split('/').pop()?.trim() ?? ''
  if (!fileName || fileName === '.' || fileName === '..') {
    throw new Error(`[theme] Invalid theme asset path: ${themePath}`)
  }
  return fileName
}

export function getExpectedThemePackFilePaths (pack: ThemePack): string[] {
  const fileNames = new Set<string>()
  Object.values(pack.icons).forEach(path => fileNames.add(getThemeAssetFileName(path)))
  Object.values(pack.healthIcons).forEach(path => fileNames.add(getThemeAssetFileName(path)))
  return [...fileNames].sort().map(fileName => `icons/${fileName}`)
}

export function isSafeThemePackRelativePath (path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\') || path.includes('?') || path.includes('#')) {
    return false
  }

  const segments = path.split('/')
  return segments.length === 2 &&
    segments[0] === 'icons' &&
    segments[1].toLowerCase().endsWith('.png') &&
    segments.every(segment => segment !== '.' && segment !== '..')
}

export function validateThemePackManifest (value: unknown, pack: ThemePack): ThemePackManifest {
  if (pack.assetDelivery.kind !== 'remote') {
    throw new Error(`[theme] Bundled theme "${pack.meta.name}" cannot load a remote manifest.`)
  }
  if (!isRecord(value)) {
    throw new Error('[theme] Theme manifest must be an object.')
  }
  if (value.schemaVersion !== THEME_PACK_MANIFEST_SCHEMA_VERSION) {
    throw new Error(`[theme] Unsupported theme manifest schema: ${String(value.schemaVersion)}`)
  }
  if (value.theme !== pack.meta.name || value.version !== pack.assetDelivery.version) {
    throw new Error('[theme] Theme manifest identity does not match the registered theme pack.')
  }
  if (!Array.isArray(value.files)) {
    throw new Error('[theme] Theme manifest files must be an array.')
  }

  const seen = new Set<string>()
  const files = value.files.map((rawFile, index): ThemePackManifestFile => {
    if (!isRecord(rawFile)) {
      throw new Error(`[theme] Theme manifest file #${index + 1} must be an object.`)
    }
    const path = typeof rawFile.path === 'string' ? rawFile.path : ''
    const size = rawFile.size
    const sha1 = typeof rawFile.sha1 === 'string' ? rawFile.sha1.toLowerCase() : ''
    if (!isSafeThemePackRelativePath(path)) {
      throw new Error(`[theme] Unsafe theme manifest path: ${path}`)
    }
    if (!Number.isInteger(size) || Number(size) <= 0) {
      throw new Error(`[theme] Invalid theme manifest size for ${path}.`)
    }
    if (!/^[a-f0-9]{40}$/.test(sha1)) {
      throw new Error(`[theme] Invalid SHA-1 for ${path}.`)
    }
    if (seen.has(path)) {
      throw new Error(`[theme] Duplicate theme manifest path: ${path}`)
    }
    seen.add(path)
    return { path, size: Number(size), sha1 }
  }).sort((left, right) => left.path.localeCompare(right.path))

  const expected = getExpectedThemePackFilePaths(pack)
  const missing = expected.filter(path => !seen.has(path))
  if (missing.length) {
    throw new Error(`[theme] Theme manifest is missing ${missing.length} required file(s): ${missing.join(', ')}`)
  }

  return {
    schemaVersion: THEME_PACK_MANIFEST_SCHEMA_VERSION,
    theme: pack.meta.name,
    version: pack.assetDelivery.version,
    files
  }
}

function encodeObjectPath (path: string): string {
  return path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/')
}

export function getThemeObjectAssetBaseUrl (assetBaseUrl: string, apiBaseUrl: string): string {
  const configured = assetBaseUrl.trim().replace(/\/$/, '')
  if (configured) return configured
  return `${apiBaseUrl.trim().replace(/\/$/, '')}/uploads/public`
}

export function buildThemePackBaseUrl (
  pack: ThemePack,
  assetBaseUrl: string,
  apiBaseUrl: string
): string {
  if (pack.assetDelivery.kind !== 'remote') {
    throw new Error(`[theme] Bundled theme "${pack.meta.name}" has no remote base URL.`)
  }
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(pack.assetDelivery.objectPrefix)) {
    throw new Error(`[theme] Unsafe theme object prefix: ${pack.assetDelivery.objectPrefix}`)
  }
  if (!/^[A-Za-z0-9._-]+$/.test(pack.assetDelivery.version)) {
    throw new Error(`[theme] Unsafe theme asset version: ${pack.assetDelivery.version}`)
  }
  const objectBase = getThemeObjectAssetBaseUrl(assetBaseUrl, apiBaseUrl)
  return `${objectBase}/${encodeObjectPath(pack.assetDelivery.objectPrefix)}/${encodeURIComponent(pack.assetDelivery.version)}`
}

export function buildThemePackManifestUrl (
  pack: ThemePack,
  assetBaseUrl: string,
  apiBaseUrl: string
): string {
  return `${buildThemePackBaseUrl(pack, assetBaseUrl, apiBaseUrl)}/manifest.json`
}

export function buildThemePackFileUrl (
  pack: ThemePack,
  filePath: string,
  assetBaseUrl: string,
  apiBaseUrl: string
): string {
  if (!isSafeThemePackRelativePath(filePath)) {
    throw new Error(`[theme] Unsafe theme file URL path: ${filePath}`)
  }
  return `${buildThemePackBaseUrl(pack, assetBaseUrl, apiBaseUrl)}/${encodeObjectPath(filePath)}`
}
