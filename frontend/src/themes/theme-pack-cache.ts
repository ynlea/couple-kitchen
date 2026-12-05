import type { RemoteThemeAssetDelivery, ThemeName, ThemePack } from './types'
import {
  buildThemePackFileUrl,
  buildThemePackManifestUrl,
  validateThemePackManifest
} from './theme-pack-manifest'

export const THEME_PACK_CACHE_STORAGE_KEY = 'couple-meal-theme-pack-cache-v1'
export const DEFAULT_MAX_CACHED_REMOTE_THEMES = 8
const THEME_PACK_CACHE_SCHEMA_VERSION = 1
const DOWNLOAD_CONCURRENCY = 4

export interface ThemePackPreparationProgress {
  completed: number
  total: number
  percent: number
}

export interface ThemePackCacheEntry {
  version: string
  status: 'ready'
  preparedAt: number
  lastUsedAt: number
  files: string[]
}

export interface ThemePackCacheIndex {
  schemaVersion: typeof THEME_PACK_CACHE_SCHEMA_VERSION
  entries: Partial<Record<ThemeName, ThemePackCacheEntry>>
}

export interface ThemePackCacheRuntime {
  now: () => number
  userDataPath: () => string
  getStorage: (key: string) => unknown
  setStorage: (key: string, value: unknown) => void
  requestJson: (url: string) => Promise<unknown>
  downloadFile: (url: string) => Promise<{ statusCode: number; tempFilePath: string }>
  getFileInfo: (filePath: string) => Promise<{ size: number; digest: string }>
  access: (path: string) => boolean
  mkdir: (path: string) => void
  copyFile: (source: string, destination: string) => void
  rename: (source: string, destination: string) => void
  removeDir: (path: string) => void
  readDir: (path: string) => string[]
}

export interface PrepareThemePackOptions {
  assetBaseUrl: string
  apiBaseUrl: string
  onProgress?: (progress: ThemePackPreparationProgress) => void
}

function createEmptyIndex (): ThemePackCacheIndex {
  return { schemaVersion: THEME_PACK_CACHE_SCHEMA_VERSION, entries: {} }
}

function parseCacheIndex (value: unknown): ThemePackCacheIndex {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return createEmptyIndex()
  const source = value as Partial<ThemePackCacheIndex>
  if (source.schemaVersion !== THEME_PACK_CACHE_SCHEMA_VERSION || !source.entries || typeof source.entries !== 'object') {
    return createEmptyIndex()
  }

  const entries: ThemePackCacheIndex['entries'] = {}
  Object.entries(source.entries).forEach(([theme, rawEntry]) => {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) return
    const entry = rawEntry as Partial<ThemePackCacheEntry>
    if (
      typeof entry.version !== 'string' ||
      entry.status !== 'ready' ||
      typeof entry.preparedAt !== 'number' ||
      typeof entry.lastUsedAt !== 'number' ||
      !Array.isArray(entry.files) ||
      !entry.files.every(file => typeof file === 'string')
    ) return
    entries[theme as ThemeName] = {
      version: entry.version,
      status: 'ready',
      preparedAt: entry.preparedAt,
      lastUsedAt: entry.lastUsedAt,
      files: [...entry.files]
    }
  })
  return { schemaVersion: THEME_PACK_CACHE_SCHEMA_VERSION, entries }
}

type RemoteThemePack = ThemePack & { assetDelivery: RemoteThemeAssetDelivery }

function assertRemotePack (pack: ThemePack): asserts pack is RemoteThemePack {
  if (pack.assetDelivery.kind !== 'remote') {
    throw new Error(`[theme] Theme "${pack.meta.name}" does not use remote assets.`)
  }
  if (!/^[a-z0-9-]+$/.test(pack.meta.name)) {
    throw new Error(`[theme] Unsafe theme name: ${pack.meta.name}`)
  }
  if (!/^[A-Za-z0-9._-]+$/.test(pack.assetDelivery.version)) {
    throw new Error(`[theme] Unsafe theme asset version: ${pack.assetDelivery.version}`)
  }
}

function joinLocalPath (...parts: string[]) {
  return parts
    .map((part, index) => index === 0 ? part.replace(/\/$/, '') : part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/')
}

export function createThemePackCache (runtime: ThemePackCacheRuntime) {
  let loadedIndex: ThemePackCacheIndex | undefined
  const inFlight = new Map<string, Promise<void>>()
  const validatedReadyVersions = new Set<string>()

  function readIndex () {
    if (!loadedIndex) {
      try {
        loadedIndex = parseCacheIndex(runtime.getStorage(THEME_PACK_CACHE_STORAGE_KEY))
      } catch {
        loadedIndex = createEmptyIndex()
      }
    }
    return loadedIndex
  }

  function persistIndex () {
    runtime.setStorage(THEME_PACK_CACHE_STORAGE_KEY, readIndex())
  }

  function getThemeRoot (pack: ThemePack) {
    const root = runtime.userDataPath()
    if (!root) throw new Error('[theme] User data path is unavailable.')
    return joinLocalPath(root, 'couple-kitchen', 'theme-packs', pack.meta.name)
  }

  function getVersionRoot (pack: ThemePack) {
    assertRemotePack(pack)
    return joinLocalPath(getThemeRoot(pack), pack.assetDelivery.version)
  }

  function getReadyEntry (pack: ThemePack): ThemePackCacheEntry | undefined {
    if (pack.assetDelivery.kind !== 'remote') return undefined
    const entry = readIndex().entries[pack.meta.name]
    if (!entry || entry.version !== pack.assetDelivery.version) return undefined
    const readyKey = `${pack.meta.name}@${entry.version}`
    const versionRoot = getVersionRoot(pack)
    const hasCompleteFiles = validatedReadyVersions.has(readyKey) || (
      runtime.access(versionRoot) &&
      entry.files.every(file => runtime.access(joinLocalPath(versionRoot, file)))
    )
    if (!hasCompleteFiles) {
      delete readIndex().entries[pack.meta.name]
      try { persistIndex() } catch { /* Retry preparation when storage is writable again. */ }
      return undefined
    }
    validatedReadyVersions.add(readyKey)
    return entry
  }

  function isReady (pack: ThemePack) {
    return pack.assetDelivery.kind === 'bundled' || Boolean(getReadyEntry(pack))
  }

  function getLocalFilePath (pack: ThemePack, fileName: string): string | undefined {
    const entry = getReadyEntry(pack)
    if (!entry) return undefined
    const relativePath = `icons/${fileName}`
    if (!entry.files.includes(relativePath)) return undefined
    return joinLocalPath(getVersionRoot(pack), relativePath)
  }

  function touch (pack: ThemePack) {
    const entry = getReadyEntry(pack)
    if (!entry) return
    entry.lastUsedAt = runtime.now()
    try { persistIndex() } catch { /* Last-used metadata is best effort. */ }
  }

  function prune (
    packs: ThemePack[],
    protectedThemes: readonly ThemeName[],
    maxRemoteThemes = DEFAULT_MAX_CACHED_REMOTE_THEMES
  ) {
    const protectedSet = new Set<ThemeName>(protectedThemes)
    const candidates = packs
      .filter(pack => pack.assetDelivery.kind === 'remote')
      .map(pack => ({ pack, entry: readIndex().entries[pack.meta.name] }))
      .filter((item): item is { pack: ThemePack; entry: ThemePackCacheEntry } => Boolean(item.entry))
      .sort((left, right) => left.entry.lastUsedAt - right.entry.lastUsedAt)

    let retained = candidates.length
    candidates.forEach(({ pack, entry }) => {
      if (retained <= maxRemoteThemes || protectedSet.has(pack.meta.name)) return
      delete readIndex().entries[pack.meta.name]
      validatedReadyVersions.delete(`${pack.meta.name}@${entry.version}`)
      removeDirBestEffort(getThemeRoot(pack))
      retained -= 1
    })
    try { persistIndex() } catch { /* Space cleanup metadata is best effort. */ }
  }

  function removeDirBestEffort (path: string) {
    try {
      if (runtime.access(path)) runtime.removeDir(path)
    } catch {
      // Cache cleanup must never block activation or retries.
    }
  }

  function cleanupOldVersions (pack: ThemePack) {
    if (pack.assetDelivery.kind !== 'remote') return
    try {
      const currentVersion = pack.assetDelivery.version
      runtime.readDir(getThemeRoot(pack)).forEach(name => {
        if (name !== currentVersion) removeDirBestEffort(joinLocalPath(getThemeRoot(pack), name))
      })
    } catch {
      // Directory may not exist on the first preparation.
    }
  }

  async function prepare (pack: ThemePack, options: PrepareThemePackOptions): Promise<void> {
    assertRemotePack(pack)
    if (getReadyEntry(pack)) {
      touch(pack)
      options.onProgress?.({ completed: 1, total: 1, percent: 100 })
      return
    }

    const key = `${pack.meta.name}@${pack.assetDelivery.version}`
    const existing = inFlight.get(key)
    if (existing) return existing

    const promise = prepareInternal(pack, options).finally(() => inFlight.delete(key))
    inFlight.set(key, promise)
    return promise
  }

  async function prepareInternal (pack: ThemePack, options: PrepareThemePackOptions) {
    if (pack.assetDelivery.kind !== 'remote') return
    const manifestUrl = buildThemePackManifestUrl(pack, options.assetBaseUrl, options.apiBaseUrl)
    const manifest = validateThemePackManifest(await runtime.requestJson(manifestUrl), pack)
    const finalRoot = getVersionRoot(pack)
    const downloadingRoot = `${finalRoot}.downloading`

    removeDirBestEffort(downloadingRoot)
    runtime.mkdir(joinLocalPath(downloadingRoot, 'icons'))
    options.onProgress?.({ completed: 0, total: manifest.files.length, percent: 0 })

    let cursor = 0
    let completed = 0
    const worker = async () => {
      while (cursor < manifest.files.length) {
        const file = manifest.files[cursor]
        cursor += 1
        const url = buildThemePackFileUrl(pack, file.path, options.assetBaseUrl, options.apiBaseUrl)
        const downloaded = await runtime.downloadFile(url)
        if (downloaded.statusCode !== 200 || !downloaded.tempFilePath) {
          throw new Error(`[theme] Download failed for ${file.path} (HTTP ${downloaded.statusCode}).`)
        }
        const info = await runtime.getFileInfo(downloaded.tempFilePath)
        if (info.size !== file.size || info.digest.toLowerCase() !== file.sha1) {
          throw new Error(`[theme] Download verification failed for ${file.path}.`)
        }
        runtime.copyFile(downloaded.tempFilePath, joinLocalPath(downloadingRoot, file.path))
        completed += 1
        options.onProgress?.({
          completed,
          total: manifest.files.length,
          percent: Math.round((completed / manifest.files.length) * 100)
        })
      }
    }

    try {
      await Promise.all(Array.from(
        { length: Math.min(DOWNLOAD_CONCURRENCY, Math.max(manifest.files.length, 1)) },
        worker
      ))
      removeDirBestEffort(finalRoot)
      runtime.rename(downloadingRoot, finalRoot)
      const now = runtime.now()
      readIndex().entries[pack.meta.name] = {
        version: pack.assetDelivery.version,
        status: 'ready',
        preparedAt: now,
        lastUsedAt: now,
        files: manifest.files.map(file => file.path)
      }
      persistIndex()
      validatedReadyVersions.add(`${pack.meta.name}@${pack.assetDelivery.version}`)
      cleanupOldVersions(pack)
    } catch (error) {
      removeDirBestEffort(downloadingRoot)
      throw error
    }
  }

  return {
    getLocalFilePath,
    isReady,
    prepare,
    prune,
    touch,
    /** Test/support hook; production code should not mutate cache metadata directly. */
    readIndex
  }
}
