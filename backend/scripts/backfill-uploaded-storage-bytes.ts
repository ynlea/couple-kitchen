import 'dotenv/config'
import { HeadObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3'
import { PrismaClient } from '@prisma/client'
import { getVariantObjectKey } from '../src/uploads/image-variants'

const DEFAULT_BUCKET = 'couple-meal'
const DEFAULT_REGION = 'us-east-1'
const prisma = new PrismaClient()
const defaultBucket = process.env.S3_BUCKET ?? DEFAULT_BUCKET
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
  concurrency: number
}

interface Stats {
  scanned: number
  updated: number
  unchanged: number
  failed: number
  totalBytesBefore: number
  totalBytesAfter: number
}

const options = parseOptions(process.argv.slice(2))
const stats: Stats = {
  scanned: 0,
  updated: 0,
  unchanged: 0,
  failed: 0,
  totalBytesBefore: 0,
  totalBytesAfter: 0
}

if (process.argv.includes('--help')) {
  console.log('Usage: ts-node scripts/backfill-uploaded-storage-bytes.ts [--execute] [--limit <n>] [--concurrency <n>]')
  process.exit(0)
}

async function main () {
  const rows = await prisma.uploadedObject.findMany({
    orderBy: { createdAt: 'asc' },
    take: options.limit,
    select: {
      id: true,
      bucket: true,
      objectKey: true,
      size: true,
      storageBytes: true
    }
  })

  stats.scanned = rows.length
  console.log(JSON.stringify({
    mode: options.execute ? 'execute' : 'dry-run',
    defaultBucket,
    limit: options.limit ?? null,
    concurrency: options.concurrency,
    scanned: rows.length
  }, null, 2))

  let cursor = 0
  async function worker () {
    while (cursor < rows.length) {
      const row = rows[cursor]
      cursor += 1
      await processRow(row)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(options.concurrency, Math.max(rows.length, 1)) }, worker)
  )
  console.log(JSON.stringify(stats, null, 2))
}

async function processRow (row: {
  id: string
  bucket: string
  objectKey: string
  size: number
  storageBytes: number
}) {
  try {
    const bucket = row.bucket || defaultBucket
    const [originalBytes, thumbnailBytes, displayBytes] = await Promise.all([
      readObjectSize(bucket, row.objectKey),
      readObjectSize(bucket, getVariantObjectKey(row.objectKey, 'thumbnail')),
      readObjectSize(bucket, getVariantObjectKey(row.objectKey, 'display'))
    ])

    const computedBytes = (originalBytes ?? row.size) + (thumbnailBytes ?? 0) + (displayBytes ?? 0)
    stats.totalBytesBefore += row.storageBytes
    stats.totalBytesAfter += computedBytes

    if (computedBytes === row.storageBytes) {
      stats.unchanged += 1
      return
    }

    if (options.execute) {
      await prisma.uploadedObject.update({
        where: { id: row.id },
        data: { storageBytes: computedBytes }
      })
    }
    stats.updated += 1
  } catch (error) {
    stats.failed += 1
    console.error(JSON.stringify({
      id: row.id,
      objectKey: row.objectKey,
      error: error instanceof Error ? error.message : String(error)
    }))
  }
}

async function readObjectSize (bucket: string, key: string): Promise<number | null> {
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return typeof head.ContentLength === 'number' && head.ContentLength >= 0
      ? head.ContentLength
      : null
  } catch (error) {
    if (isMissingObjectError(error)) return null
    throw error
  }
}

function parseOptions (args: string[]): Options {
  const execute = args.includes('--execute')
  const concurrency = readPositiveInt(args, '--concurrency') ?? 4
  const limit = readPositiveInt(args, '--limit')
  return { execute, limit, concurrency }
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

function isMissingObjectError (error: unknown) {
  return error instanceof S3ServiceException &&
    (error.name === 'NoSuchKey' || error.name === 'NotFound' || error.$metadata.httpStatusCode === 404)
}

main()
  .catch(error => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
