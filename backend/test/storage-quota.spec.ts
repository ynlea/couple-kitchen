import { BadRequestException, PayloadTooLargeException } from '@nestjs/common'
import { setTimeout } from 'node:timers'
import sharp from 'sharp'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  BYTES_PER_GB,
  BYTES_PER_MB,
  collectReferencedObjectKeysFromJson,
  DEFAULT_STORAGE_QUOTA_BYTES,
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  normalizeReferencedObjectKey,
  resolveEffectiveStorageQuota
} from '../src/uploads/storage-quota.constants'
import { StorageQuotaService } from '../src/uploads/storage-quota.service'
import { UploadOrphanCleanupService } from '../src/uploads/upload-orphan-cleanup.service'
import { UploadsService, type UploadedReviewPhoto } from '../src/uploads/uploads.service'

describe('storage-quota pure rules', () => {
  it('resolves default 800 MB quota and custom per-household quota', () => {
    expect(DEFAULT_STORAGE_QUOTA_BYTES).toBe(800 * BYTES_PER_MB)

    expect(resolveEffectiveStorageQuota(null)).toEqual({
      limitBytes: 800 * BYTES_PER_MB,
      defaultLimitBytes: 800 * BYTES_PER_MB,
      isCustomQuota: false
    })

    expect(resolveEffectiveStorageQuota({ quotaBytes: null })).toEqual({
      limitBytes: 800 * BYTES_PER_MB,
      defaultLimitBytes: 800 * BYTES_PER_MB,
      isCustomQuota: false
    })

    expect(resolveEffectiveStorageQuota({ quotaBytes: BigInt(5 * BYTES_PER_GB) })).toEqual({
      limitBytes: 5 * BYTES_PER_GB,
      defaultLimitBytes: 800 * BYTES_PER_MB,
      isCustomQuota: true
    })

    expect(resolveEffectiveStorageQuota({ quotaBytes: BigInt(800 * BYTES_PER_MB) })).toEqual({
      limitBytes: 800 * BYTES_PER_MB,
      defaultLimitBytes: 800 * BYTES_PER_MB,
      isCustomQuota: false
    })
  })

  it('extracts normalized household object keys from urls, variants, and json snapshots', () => {
    expect(normalizeReferencedObjectKey(
      'https://assets.your-domain.example/couple-meal/households/h1/dish-images/2026-12/a.jpg.thumbnail.webp?v=1'
    )).toBe('households/h1/dish-images/2026-12/a.jpg')

    expect(normalizeReferencedObjectKey(
      'https://api.your-domain.example/api/v1/uploads/public/households/h1/avatars/u1.png'
    )).toBe('households/h1/avatars/u1.png')

    expect(normalizeReferencedObjectKey('https://example.com/theme-packs/sakura/icon.png')).toBeNull()

    const out = new Set<string>()
    collectReferencedObjectKeysFromJson({
      items: [{ imageUrl: 'https://assets.your-domain.example/couple-meal/households/h1/dish-images/x.jpg' }],
      photoUrl: 'households/h1/dish-reviews/y.jpg.display.webp'
    }, out)
    expect([...out].sort()).toEqual([
      'households/h1/dish-images/x.jpg',
      'households/h1/dish-reviews/y.jpg'
    ])
  })
})

describe('StorageQuotaService & UploadsService enforcement', () => {
  it('allows exact limit boundary and rejects 1 byte over limit with structured error', async () => {
    const prisma = {
      householdStorageQuota: {
        findUnique: jest.fn().mockResolvedValue(null)
      },
      uploadedObject: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { storageBytes: DEFAULT_STORAGE_QUOTA_BYTES - 100, size: DEFAULT_STORAGE_QUOTA_BYTES - 100 },
          _count: { _all: 10 }
        })
      }
    } as unknown as PrismaService

    const service = new StorageQuotaService(prisma)

    await expect(service.assertCanUpload('hh-1', 100)).resolves.toMatchObject({
      usedBytes: DEFAULT_STORAGE_QUOTA_BYTES - 100,
      limitBytes: DEFAULT_STORAGE_QUOTA_BYTES,
      remainingBytes: 100
    })

    try {
      await service.assertCanUpload('hh-1', 101)
      throw new Error('Expected quota error')
    } catch (error) {
      expect(error).toBeInstanceOf(PayloadTooLargeException)
      const response = (error as PayloadTooLargeException).getResponse()
      expect(response).toMatchObject({
        code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
        usedBytes: DEFAULT_STORAGE_QUOTA_BYTES - 100,
        limitBytes: DEFAULT_STORAGE_QUOTA_BYTES,
        requestedBytes: 101,
        remainingBytes: 100
      })
    }
  })

  it('serializes concurrent household uploads and persists total storageBytes', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 4,
        background: { r: 240, g: 180, b: 200, alpha: 1 }
      }
    }).png().toBuffer()

    let currentUsedBytes = DEFAULT_STORAGE_QUOTA_BYTES - 300
    const putObject = jest.fn().mockImplementation(async () => {
      await new Promise(resolve => setTimeout(resolve, 15))
    })
    const create = jest.fn().mockImplementation(async (input: {
      data: {
        bucket: string
        objectKey: string
        contentType: string
        size: number
        storageBytes: number
      }
    }) => {
      currentUsedBytes += input.data.storageBytes
      return {
        id: 'obj-1',
        bucket: input.data.bucket,
        objectKey: input.data.objectKey,
        contentType: input.data.contentType,
        size: input.data.size,
        storageBytes: input.data.storageBytes,
        createdAt: new Date('2026-12-06T00:00:00.000Z')
      }
    })
    const prisma = {
      householdStorageQuota: {
        findUnique: jest.fn().mockResolvedValue(null)
      },
      uploadedObject: {
        aggregate: jest.fn().mockImplementation(async () => ({
          _sum: { storageBytes: currentUsedBytes, size: currentUsedBytes },
          _count: { _all: 1 }
        })),
        create
      }
    } as unknown as PrismaService

    const quotaService = new StorageQuotaService(prisma)
    const sessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'hh-1',
        userId: 'user-1',
        role: 'owner'
      })
    } as unknown as CurrentSessionService

    const uploadsService = new UploadsService(prisma, sessionService, quotaService)
    const overrides = uploadsService as unknown as {
      putObject: (key: string, file: UploadedReviewPhoto) => Promise<void>
      getPublicUrl: (key: string) => string
    }
    overrides.putObject = putObject
    overrides.getPublicUrl = (key: string) => `https://assets.example/${key}`

    const file: UploadedReviewPhoto = {
      buffer: pngBuffer,
      mimetype: 'image/png',
      originalname: 'dish.png',
      size: pngBuffer.length
    }

    const results = await Promise.allSettled([
      uploadsService.uploadMedicineImage('user-1', file),
      uploadsService.uploadMedicineImage('user-1', file)
    ])

    const fulfilled = results.filter(r => r.status === 'fulfilled')
    const rejected = results.filter(r => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(PayloadTooLargeException)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0].data.storageBytes).toBeGreaterThan(pngBuffer.length)
  })

  it('adjusts household storage quota to custom 5 GB or resets to default and logs history', async () => {
    const savedQuota = {
      quotaBytes: BigInt(5 * BYTES_PER_GB)
    }
    const logCreate = jest.fn().mockResolvedValue({ id: 'log-1' })
    const upsert = jest.fn().mockResolvedValue(savedQuota)
    const tx = {
      householdStorageQuota: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert
      },
      householdStorageQuotaLog: {
        create: logCreate
      }
    }
    const prisma = {
      $transaction: jest.fn().mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
      householdStorageQuota: {
        findUnique: jest.fn().mockResolvedValue(savedQuota)
      },
      uploadedObject: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { storageBytes: 1024, size: 1024 },
          _count: { _all: 1 }
        })
      }
    } as unknown as PrismaService

    const service = new StorageQuotaService(prisma)
    const result = await service.adjustHouseholdStorageQuota({
      householdId: 'hh-1',
      actorUserId: 'admin-1',
      quotaBytes: 5 * BYTES_PER_GB,
      note: '专属空间'
    })

    expect(logCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        householdId: 'hh-1',
        actorUserId: 'admin-1',
        fromQuotaBytes: null,
        toQuotaBytes: BigInt(5 * BYTES_PER_GB),
        note: '专属空间'
      })
    }))
    expect(result.summary).toMatchObject({
      limitBytes: 5 * BYTES_PER_GB,
      defaultLimitBytes: DEFAULT_STORAGE_QUOTA_BYTES,
      isCustomQuota: true
    })

    await expect(service.adjustHouseholdStorageQuota({
      householdId: 'hh-1',
      actorUserId: 'admin-1',
      quotaBytes: 0
    })).rejects.toBeInstanceOf(BadRequestException)
  })
})

describe('UploadOrphanCleanupService', () => {
  function createCleanupPrisma (overrides: Partial<Record<string, unknown>> = {}) {
    return {
      uploadedObject: {
        findMany: jest.fn().mockResolvedValue([]),
        delete: jest.fn().mockResolvedValue({ id: 'deleted' })
      },
      dish: { findMany: jest.fn().mockResolvedValue([]) },
      dishImage: { findMany: jest.fn().mockResolvedValue([]) },
      dishRecipeStep: { findMany: jest.fn().mockResolvedValue([]) },
      orderItem: { findMany: jest.fn().mockResolvedValue([]) },
      dishReview: { findMany: jest.fn().mockResolvedValue([]) },
      medicine: { findMany: jest.fn().mockResolvedValue([]) },
      anniversary: { findMany: jest.fn().mockResolvedValue([]) },
      journalEvent: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      ...overrides
    } as unknown as PrismaService
  }

  it('keeps objects referenced by order snapshots, journal snapshots, recipes, anniversaries, and avatars while deleting orphans', async () => {
    const candidates = [
      { id: '1', householdId: 'hh-1', ownerUserId: 'u-1', bucket: 'couple-meal', objectKey: 'households/hh-1/dish-images/order-snap.jpg', size: 100, storageBytes: 160 },
      { id: '2', householdId: 'hh-1', ownerUserId: 'u-1', bucket: 'couple-meal', objectKey: 'households/hh-1/dish-reviews/journal-snap.jpg', size: 100, storageBytes: 170 },
      { id: '3', householdId: 'hh-1', ownerUserId: 'u-left', bucket: 'couple-meal', objectKey: 'households/hh-1/avatars/left-user.png', size: 100, storageBytes: 180 },
      { id: '4', householdId: 'hh-1', ownerUserId: 'u-1', bucket: 'couple-meal', objectKey: 'households/hh-1/dish-images/anniversary.jpg', size: 100, storageBytes: 190 },
      { id: '5', householdId: 'hh-1', ownerUserId: 'u-1', bucket: 'couple-meal', objectKey: 'households/hh-1/dish-images/orphan-1.jpg', size: 200, storageBytes: 320 }
    ]

    const prisma = createCleanupPrisma({
      uploadedObject: {
        findMany: jest.fn().mockResolvedValue(candidates),
        delete: jest.fn().mockResolvedValue({ id: '5' })
      },
      orderItem: {
        findMany: jest.fn().mockResolvedValue([
          { dishImageSnapshot: 'https://assets.your-domain.example/couple-meal/households/hh-1/dish-images/order-snap.jpg?v=1' }
        ])
      },
      journalEvent: {
        findMany: jest.fn().mockResolvedValue([
          { payloadSnapshot: { photoUrl: 'https://assets.your-domain.example/couple-meal/households/hh-1/dish-reviews/journal-snap.jpg' } }
        ])
      },
      anniversary: {
        findMany: jest.fn().mockResolvedValue([
          { coverObjectKey: 'households/hh-1/dish-images/anniversary.jpg' }
        ])
      },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { avatarUrl: 'https://assets.your-domain.example/couple-meal/households/hh-1/avatars/left-user.png' }
        ])
      }
    })

    const deleteObjectWithVariants = jest.fn().mockResolvedValue(undefined)
    const uploadsService = { deleteObjectWithVariants } as unknown as UploadsService
    const cleanupService = new UploadOrphanCleanupService(prisma, uploadsService)

    const result = await cleanupService.cleanup({ now: new Date('2026-12-06T00:00:00.000Z') })

    expect(result).toEqual({
      scanned: 5,
      kept: 4,
      deleted: 1,
      failed: 0,
      freedBytes: 320,
      deletedObjectKeys: ['households/hh-1/dish-images/orphan-1.jpg']
    })
    expect(deleteObjectWithVariants).toHaveBeenCalledTimes(1)
    expect(deleteObjectWithVariants).toHaveBeenCalledWith('couple-meal', 'households/hh-1/dish-images/orphan-1.jpg')
    expect(prisma.uploadedObject.delete).toHaveBeenCalledWith({ where: { id: '5' } })
  })

  it('keeps DB row intact if S3 deletion fails', async () => {
    const prisma = createCleanupPrisma({
      uploadedObject: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'orphan-1', householdId: 'hh-1', ownerUserId: null, bucket: 'couple-meal', objectKey: 'households/hh-1/dish-images/fail.jpg', size: 100, storageBytes: 150 }
        ]),
        delete: jest.fn()
      }
    })
    const uploadsService = {
      deleteObjectWithVariants: jest.fn().mockRejectedValue(new Error('S3 network timeout'))
    } as unknown as UploadsService

    const cleanupService = new UploadOrphanCleanupService(prisma, uploadsService)
    const result = await cleanupService.cleanup()

    expect(result).toMatchObject({ scanned: 1, deleted: 0, failed: 1, freedBytes: 0 })
    expect(prisma.uploadedObject.delete).not.toHaveBeenCalled()
  })
})
