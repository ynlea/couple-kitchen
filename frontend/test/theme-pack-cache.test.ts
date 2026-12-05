import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createThemePackCache,
  DEFAULT_MAX_CACHED_REMOTE_THEMES,
  type ThemePackCacheRuntime
} from '../src/themes/theme-pack-cache.ts'
import {
  buildThemePackFileUrl,
  buildThemePackManifestUrl,
  getExpectedThemePackFilePaths,
  getThemeAssetFileName,
  isSafeThemePackRelativePath,
  validateThemePackManifest,
  type ThemePackManifest
} from '../src/themes/theme-pack-manifest.ts'
import type { ThemePack } from '../src/themes/types.ts'
import { createThemeSelectionGuard, resolveThemeStartupState } from '../src/themes/theme-selection-guard.ts'
import {
  assertThemeAssetDeliveryPolicy,
  getRegisteredThemeNames,
  getThemePack
} from '../src/themes/registry.ts'
import { REMOTE_THEME_BOOTSTRAP_ASSETS } from '../config/theme-assets.ts'

const SHA1_A = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const SHA1_B = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

function createPack (version = 'v1'): ThemePack {
  return {
    meta: {
      name: 'cloud-frosting',
      label: '云端糖霜',
      description: 'test',
      className: 'theme-cloud-frosting',
      previewIcon: 'deco-cluster'
    },
    icons: {
      menu: '/assets/theme/cloud-frosting/icons/menu.png',
      'deco-cluster': '/assets/theme/cloud-frosting/icons/cloud-cluster.png'
    },
    healthIcons: {
      'hc-bbt': '/assets/theme/cloud-frosting/icons/bbt-thermometer.png'
    },
    chrome: {},
    assetDelivery: {
      kind: 'remote',
      version,
      objectPrefix: 'theme-packs/cloud-frosting',
      bootstrapIconNames: ['menu', 'deco-cluster']
    }
  } as unknown as ThemePack
}

function createManifest (version = 'v1'): ThemePackManifest {
  return {
    schemaVersion: 1,
    theme: 'cloud-frosting',
    version,
    files: [
      { path: 'icons/bbt-thermometer.png', size: 11, sha1: SHA1_A },
      { path: 'icons/cloud-cluster.png', size: 12, sha1: SHA1_B },
      { path: 'icons/menu.png', size: 11, sha1: SHA1_A }
    ]
  }
}

function createRuntime (manifest = createManifest()) {
  const storage = new Map<string, unknown>()
  const files = new Set<string>(['/user'])
  let requestCount = 0
  let downloadCount = 0
  const runtime: ThemePackCacheRuntime = {
    now: () => 1_000,
    userDataPath: () => '/user',
    getStorage: key => storage.get(key),
    setStorage: (key, value) => storage.set(key, structuredClone(value)),
    requestJson: async () => {
      requestCount += 1
      await Promise.resolve()
      return structuredClone(manifest)
    },
    downloadFile: async url => {
      downloadCount += 1
      return { statusCode: 200, tempFilePath: `/tmp/${url.split('/').pop()}` }
    },
    getFileInfo: async filePath => {
      if (filePath.endsWith('cloud-cluster.png')) return { size: 12, digest: SHA1_B }
      return { size: 11, digest: SHA1_A }
    },
    access: path => files.has(path),
    mkdir: path => {
      files.add(path)
      const parent = path.slice(0, path.lastIndexOf('/'))
      if (parent) files.add(parent)
    },
    copyFile: (_source, destination) => files.add(destination),
    rename: (source, destination) => {
      for (const path of [...files]) {
        if (path === source || path.startsWith(`${source}/`)) {
          files.delete(path)
          files.add(`${destination}${path.slice(source.length)}`)
        }
      }
    },
    removeDir: path => {
      for (const file of [...files]) {
        if (file === path || file.startsWith(`${path}/`)) files.delete(file)
      }
    },
    readDir: path => [...files]
      .filter(file => file.startsWith(`${path}/`))
      .map(file => file.slice(path.length + 1).split('/')[0])
      .filter((value, index, list) => value && list.indexOf(value) === index)
  }
  return {
    runtime,
    storage,
    directories: files,
    get requestCount () { return requestCount },
    get downloadCount () { return downloadCount }
  }
}

test('validates required files and rejects unsafe paths', () => {
  const pack = createPack()
  assert.deepEqual(getExpectedThemePackFilePaths(pack), [
    'icons/bbt-thermometer.png',
    'icons/cloud-cluster.png',
    'icons/menu.png'
  ])
  assert.equal(isSafeThemePackRelativePath('icons/menu.png'), true)
  assert.equal(isSafeThemePackRelativePath('../icons/menu.png'), false)
  assert.equal(isSafeThemePackRelativePath('icons\\menu.png'), false)
  assert.equal(validateThemePackManifest(createManifest(), pack).files.length, 3)
  assert.throws(() => validateThemePackManifest({
    ...createManifest(),
    files: createManifest().files.slice(0, 2)
  }, pack), /missing 1 required file/)
})

test('builds versioned URLs from configured asset base or API fallback', () => {
  const pack = createPack()
  assert.equal(
    buildThemePackManifestUrl(pack, 'https://assets.example.com/', 'https://api.example.com/api/v1'),
    'https://assets.example.com/theme-packs/cloud-frosting/v1/manifest.json'
  )
  assert.equal(
    buildThemePackFileUrl(pack, 'icons/menu.png', '', 'https://api.example.com/api/v1/'),
    'https://api.example.com/api/v1/uploads/public/theme-packs/cloud-frosting/v1/icons/menu.png'
  )
})

test('deduplicates preparation and marks a complete version ready', async () => {
  const harness = createRuntime()
  const cache = createThemePackCache(harness.runtime)
  const pack = createPack()
  const first = cache.prepare(pack, { assetBaseUrl: '', apiBaseUrl: 'https://api.example.com/api/v1' })
  const second = cache.prepare(pack, { assetBaseUrl: '', apiBaseUrl: 'https://api.example.com/api/v1' })
  await Promise.all([first, second])

  assert.equal(harness.requestCount, 1)
  assert.equal(harness.downloadCount, 3)
  assert.equal(cache.isReady(pack), true)
  assert.equal(
    cache.getLocalFilePath(pack, 'menu.png'),
    '/user/couple-kitchen/theme-packs/cloud-frosting/v1/icons/menu.png'
  )
})

test('does not mark a failed digest as ready', async () => {
  const harness = createRuntime()
  harness.runtime.getFileInfo = async () => ({ size: 11, digest: SHA1_B })
  const cache = createThemePackCache(harness.runtime)
  const pack = createPack()
  await assert.rejects(
    cache.prepare(pack, { assetBaseUrl: '', apiBaseUrl: 'https://api.example.com/api/v1' }),
    /verification failed/
  )
  assert.equal(cache.isReady(pack), false)
})

test('invalidates an old cached version when the registered version changes', async () => {
  const harness = createRuntime()
  const firstCache = createThemePackCache(harness.runtime)
  await firstCache.prepare(createPack('v1'), {
    assetBaseUrl: '',
    apiBaseUrl: 'https://api.example.com/api/v1'
  })

  const nextCache = createThemePackCache(harness.runtime)
  assert.equal(nextCache.isReady(createPack('v2')), false)
})

test('does not let an older remote preparation overwrite a newer selection', () => {
  const guard = createThemeSelectionGuard('sakura')
  const cloudGeneration = guard.select('cloud-frosting')
  const sakuraGeneration = guard.select('sakura')

  assert.equal(guard.isCurrent('cloud-frosting', cloudGeneration), false)
  assert.equal(guard.isCurrent('sakura', sakuraGeneration), true)
})

test('enforces bundled default and remote non-default theme delivery', () => {
  assert.deepEqual(getRegisteredThemeNames(), ['sakura', 'cloud-frosting', 'starry-taro', 'moonlit-pearl', 'retro-pixel'])
  assert.doesNotThrow(() => assertThemeAssetDeliveryPolicy('sakura'))
})

test('keeps build bootstrap filenames aligned with semantic theme metadata', () => {
  getRegisteredThemeNames().forEach(theme => {
    const pack = getThemePack(theme)
    if (pack.assetDelivery.kind !== 'remote') return

    const expected = [...new Set(pack.assetDelivery.bootstrapIconNames.map(name =>
      getThemeAssetFileName(pack.icons[name])
    ))].sort()
    const configured = REMOTE_THEME_BOOTSTRAP_ASSETS
      .filter(asset => asset.theme === theme)
      .map(asset => asset.fileName)
      .sort()
    assert.deepEqual(configured, expected, `bootstrap assets drifted for ${theme}`)
  })
})

test('migrates a legacy remote active theme to bundled fallback until cache is ready', () => {
  assert.deepEqual(resolveThemeStartupState({
    legacyActive: 'cloud-frosting',
    defaultTheme: 'sakura',
    canActivate: theme => theme === 'sakura'
  }), {
    active: 'sakura',
    preference: 'cloud-frosting'
  })
  assert.deepEqual(resolveThemeStartupState({
    legacyActive: 'cloud-frosting',
    defaultTheme: 'sakura',
    canActivate: () => true
  }), {
    active: 'cloud-frosting',
    preference: 'cloud-frosting'
  })
  assert.deepEqual(resolveThemeStartupState({
    legacyActive: undefined,
    storedPreference: undefined,
    defaultTheme: 'sakura',
    canActivate: () => true
  }), {
    active: 'sakura',
    preference: 'sakura'
  })
})

test('retains up to 8 cached remote themes by default before pruning oldest unprotected entry', () => {
  assert.equal(DEFAULT_MAX_CACHED_REMOTE_THEMES, 8)
  const harness = createRuntime()
  const cache = createThemePackCache(harness.runtime)
  const themeIds = Array.from({ length: 9 }, (_, i) => `remote-theme-${i + 1}`)
  const packs = themeIds.map(name => ({
    ...createPack('v1'),
    meta: { ...createPack('v1').meta, name }
  }) as unknown as ThemePack)

  const index = cache.readIndex()
  packs.forEach((pack, idx) => {
    const versionRoot = `/user/couple-kitchen/theme-packs/${pack.meta.name}/v1`
    harness.directories.add(versionRoot)
    harness.directories.add(`${versionRoot}/icons/menu.png`)
    index.entries[pack.meta.name] = {
      version: 'v1',
      status: 'ready',
      preparedAt: 100 + idx,
      lastUsedAt: 100 + idx,
      files: ['icons/menu.png']
    }
  })

  cache.prune(packs, [packs[8].meta.name])
  const remaining = Object.keys(cache.readIndex().entries)
  assert.equal(remaining.length, 8)
  assert.equal(remaining.includes('remote-theme-1'), false)
  assert.equal(remaining.includes('remote-theme-2'), true)
  assert.equal(remaining.includes('remote-theme-9'), true)
})
