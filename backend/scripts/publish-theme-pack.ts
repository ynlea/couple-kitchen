import 'dotenv/config'
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException
} from '@aws-sdk/client-s3'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'

const DEFAULT_BUCKET = 'couple-meal'
const DEFAULT_REGION = 'us-east-1'
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
const MANIFEST_SCHEMA_VERSION = 1

export interface ThemePackManifestFile {
  path: string
  size: number
  sha1: string
}

export interface ThemePackManifest {
  schemaVersion: typeof MANIFEST_SCHEMA_VERSION
  theme: string
  version: string
  files: ThemePackManifestFile[]
}

interface Options {
  theme: string
  version: string
  execute: boolean
  outputPath: string
}

const repoRoot = basename(process.cwd()) === 'backend'
  ? resolve(process.cwd(), '..')
  : process.cwd()

export async function createThemePackManifest (
  theme: string,
  version: string,
  iconDirectory: string
): Promise<ThemePackManifest> {
  assertSafeSegment('theme', theme, /^[a-z0-9-]+$/)
  assertSafeSegment('version', version, /^[A-Za-z0-9._-]+$/)

  const directoryStat = await stat(iconDirectory).catch(() => undefined)
  if (!directoryStat?.isDirectory()) {
    throw new Error(`Theme runtime icon directory does not exist: ${iconDirectory}`)
  }

  const names = (await readdir(iconDirectory))
    .filter(name => name.toLowerCase().endsWith('.png'))
    .sort((left, right) => left.localeCompare(right))
  if (!names.length) {
    throw new Error(`Theme runtime icon directory is empty: ${iconDirectory}`)
  }

  const files = await Promise.all(names.map(async name => {
    const buffer = await readFile(resolve(iconDirectory, name))
    if (!buffer.length) throw new Error(`Theme runtime icon is empty: ${name}`)
    return {
      path: `icons/${name}`,
      size: buffer.length,
      sha1: createHash('sha1').update(buffer).digest('hex')
    }
  }))

  return {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    theme,
    version,
    files
  }
}

function assertSafeSegment (label: string, value: string, pattern: RegExp) {
  if (!pattern.test(value)) throw new Error(`Unsafe ${label}: ${value}`)
}

function parseOptions (args: string[]): Options {
  let theme = ''
  let version = ''
  let execute = false
  let outputPath = ''

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--') {
      continue
    } else if (arg === '--execute') {
      execute = true
    } else if (arg === '--theme') {
      theme = args[index + 1] ?? ''
      index += 1
    } else if (arg === '--version') {
      version = args[index + 1] ?? ''
      index += 1
    } else if (arg === '--output') {
      outputPath = args[index + 1] ?? ''
      index += 1
    } else if (arg === '--help') {
      printHelp()
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  if (!theme || !version) {
    throw new Error('Both --theme and --version are required.')
  }
  assertSafeSegment('theme', theme, /^[a-z0-9-]+$/)
  assertSafeSegment('version', version, /^[A-Za-z0-9._-]+$/)
  return {
    theme,
    version,
    execute,
    outputPath: outputPath || resolve(repoRoot, '.runtime', 'theme-packs', theme, version, 'manifest.json')
  }
}

function printHelp () {
  console.log('Usage: ts-node scripts/publish-theme-pack.ts --theme <name> --version <version> [--output <path>] [--execute]')
  console.log('Dry-run is the default. Add --execute only when the configured S3/MinIO target should be mutated.')
}

async function ensureBucket (client: S3Client, bucket: string) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }))
  } catch (error) {
    if (!(error instanceof S3ServiceException) || error.$metadata.httpStatusCode !== 404) throw error
    await client.send(new CreateBucketCommand({ Bucket: bucket }))
  }
}

async function uploadThemePack (
  manifest: ThemePackManifest,
  iconDirectory: string
) {
  const bucket = process.env.S3_BUCKET ?? DEFAULT_BUCKET
  const client = new S3Client({
    region: process.env.S3_REGION ?? DEFAULT_REGION,
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.S3_ACCESS_KEY_ID,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
        }
      : undefined
  })
  await ensureBucket(client, bucket)

  const objectRoot = `theme-packs/${manifest.theme}/${manifest.version}`
  for (const file of manifest.files) {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: `${objectRoot}/${file.path}`,
      Body: await readFile(resolve(iconDirectory, basename(file.path))),
      ContentType: 'image/png',
      CacheControl: IMMUTABLE_CACHE_CONTROL
    }))
  }
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: `${objectRoot}/manifest.json`,
    Body: `${JSON.stringify(manifest, null, 2)}\n`,
    ContentType: 'application/json; charset=utf-8',
    CacheControl: IMMUTABLE_CACHE_CONTROL
  }))
  return { bucket, objectRoot }
}

async function main () {
  const options = parseOptions(process.argv.slice(2))
  const iconDirectory = resolve(repoRoot, 'frontend', 'src', 'assets', 'theme', options.theme, 'icons')
  const manifest = await createThemePackManifest(options.theme, options.version, iconDirectory)
  await mkdir(dirname(options.outputPath), { recursive: true })
  await writeFile(options.outputPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  const uploaded = options.execute ? await uploadThemePack(manifest, iconDirectory) : undefined
  console.log(JSON.stringify({
    mode: options.execute ? 'execute' : 'dry-run',
    theme: options.theme,
    version: options.version,
    files: manifest.files.length,
    totalBytes: manifest.files.reduce((sum, file) => sum + file.size, 0),
    manifestPath: options.outputPath,
    bucket: uploaded?.bucket ?? null,
    objectRoot: uploaded?.objectRoot ?? `theme-packs/${options.theme}/${options.version}`
  }, null, 2))
}

if (/^publish-theme-pack\.(?:ts|js)$/.test(basename(process.argv[1] ?? ''))) {
  void main().catch(error => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
