import 'dotenv/config'
import { Buffer } from 'node:buffer'
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException
} from '@aws-sdk/client-s3'
import { PrismaClient } from '@prisma/client'
import { generateImageVariants, getVariantObjectKey, type ImageVariant } from '../src/uploads/image-variants'

const DEFAULT_BUCKET = 'couple-meal'
const DEFAULT_REGION = 'us-east-1'
const IMMUTABLE_IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
const prisma = new PrismaClient()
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

interface Options {
  execute: boolean
  limit?: number
  prefix?: string
  concurrency: number
}

interface Stats {
  scanned: number
  planned: number
  processed: number
  skipped: number
  failed: number
}

const options = parseOptions(process.argv.slice(2))
const stats: Stats = { scanned: 0, planned: 0, processed: 0, skipped: 0, failed: 0 }

if (process.argv.includes('--help')) {
  console.log('Usage: ts-node scripts/backfill-uploaded-image-variants.ts [--execute] [--prefix <key-prefix>] [--limit <n>] [--concurrency <n>]')
  process.exit(0)
}

async function main () {
  const objects = await prisma.uploadedObject.findMany({
    where: options.prefix ? { objectKey: { startsWith: options.prefix } } : undefined,
    orderBy: { objectKey: 'asc' },
    take: options.limit
  })
  const originals = objects.filter(item => !isVariantKey(item.objectKey))
  stats.scanned = originals.length

  console.log(JSON.stringify({
    mode: options.execute ? 'execute' : 'dry-run',
    bucket,
    prefix: options.prefix ?? null,
    limit: options.limit ?? null,
    concurrency: options.concurrency,
    scanned: originals.length
  }, null, 2))

  let cursor = 0
  async function worker () {
    while (cursor < originals.length) {
      const item = originals[cursor]
      cursor += 1
      await processObject(item)
    }
  }

  await Promise.all(Array.from({ length: Math.min(options.concurrency, Math.max(originals.length, 1)) }, worker))
  console.log(JSON.stringify(stats, null, 2))
}

async function processObject (item: { objectKey: string; contentType: string }) {
  try {
    const missing: ImageVariant[] = []
    for (const variant of ['thumbnail', 'display'] as const) {
      if (!await objectExists(getVariantObjectKey(item.objectKey, variant))) {
        missing.push(variant)
      }
    }

    if (missing.length === 0) {
      stats.skipped += 1
      return
    }

    stats.planned += missing.length
    if (!options.execute) return

    const source = await readObject(item.objectKey)
    const generated = await generateImageVariants(source)
    for (const variant of generated) {
      if (!missing.includes(variant.variant)) continue
      await putObject(getVariantObjectKey(item.objectKey, variant.variant), variant.buffer)
    }
    stats.processed += 1
  } catch (error) {
    stats.failed += 1
    console.error(JSON.stringify({
      objectKey: item.objectKey,
      error: error instanceof Error ? error.message : String(error)
    }))
  }
}

async function objectExists (objectKey: string) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey }))
    return true
  } catch (error) {
    if (isMissingObjectError(error)) return false
    throw error
  }
}

async function readObject (objectKey: string) {
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey }))
  const body = object.Body
  if (!body || typeof body.transformToByteArray !== 'function') {
    throw new Error('Uploaded object body is unavailable.')
  }
  return Buffer.from(await body.transformToByteArray())
}

async function putObject (objectKey: string, buffer: Buffer) {
  const input = {
    Bucket: bucket,
    Key: objectKey,
    Body: buffer,
    ContentType: 'image/webp',
    CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL,
    ACL: 'public-read' as const
  }

  try {
    await client.send(new PutObjectCommand(input))
  } catch (error) {
    if (!isAclUnsupportedError(error)) throw error
    await client.send(new PutObjectCommand({
      Bucket: input.Bucket,
      Key: input.Key,
      Body: input.Body,
      ContentType: input.ContentType,
      CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL
    }))
  }
}

function parseOptions (args: string[]): Options {
  const execute = args.includes('--execute')
  const concurrency = readPositiveInt(args, '--concurrency') ?? 2
  const limit = readPositiveInt(args, '--limit')
  const prefixIndex = args.indexOf('--prefix')
  const prefix = prefixIndex >= 0 ? args[prefixIndex + 1]?.trim() : undefined

  if (prefixIndex >= 0 && !prefix) {
    throw new Error('--prefix requires a non-empty value')
  }

  return { execute, limit, prefix, concurrency }
}

function readPositiveInt (args: string[], flag: string) {
  const index = args.indexOf(flag)
  if (index < 0) return undefined
  const value = Number(args[index + 1])
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${flag} requires a positive integer`)
  }
  return value
}

function isVariantKey (objectKey: string) {
  return /\.(thumbnail|display)\.webp$/i.test(objectKey)
}

function isMissingObjectError (error: unknown) {
  return error instanceof S3ServiceException &&
    (error.name === 'NoSuchKey' || error.name === 'NotFound' || error.$metadata.httpStatusCode === 404)
}

function isAclUnsupportedError (error: unknown) {
  return error instanceof S3ServiceException &&
    (error.name === 'AccessControlListNotSupported' || error.name === 'NotImplemented')
}

main()
  .catch(error => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
