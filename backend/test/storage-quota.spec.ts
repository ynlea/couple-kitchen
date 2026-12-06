import { BadRequestException, PayloadTooLargeException } from '@nestjs/common'
import { StorageQuotaChangeReason, StorageTier } from '@prisma/client'
import { setTimeout } from 'node:timers'
import sharp from 'sharp'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import {
  BYTES_PER_GB,
  BYTES_PER_MB,
  calculateTierGrantResult,
  collectReferencedObjectKeysFromJson,
  DAY_MS,
  FREE_STORAGE_QUOTA_BYTES,
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  normalizeReferencedObjectKey,
  resolveEffectiveStorageEntitlement
} from '../src/uploads/storage-quota.constants'
import { StorageQuotaService } from '../src/uploads/storage-quota.service'
import { UploadOrphanCleanupService } from '../src/uploads/upload-orphan-cleanup.service'
import { UploadsService, type UploadedReviewPhoto } from '../src/uploads/uploads.service'

describe('storage-quota pure rules', () => {
  const now = new Date('2026-12-06T00:00:00.000Z')

  it('resolves free, active paid, expired fallback, and admin bonus quota', () => {
    expect(resolveEffectiveStorageEntitlement(null, now)).toMatchObject({
      configuredTier: StorageTier.free,
      activeTier: StorageTier.free,
      limitBytes: FREE_STORAGE_QUOTA_BYTES,
      isExpired: false
    })

    const active = resolveEffectiveStorageEntitlement({
      tier: StorageTier.basic_2gb,
      expiresAt: new Date(now.getTime() + 10 * DAY_MS),
      bonusBytes: BigInt(100 * BYTES_PER_MB)
    }, now)
    expect(active).toMatchObject({
      activeTier: StorageTier.basic_2gb,
      baseLimitBytes: 2 * BYTES_PER_GB,
      bonusBytes: 100 * BYTES_PER_MB,
      limitBytes: 2 * BYTES_PER_GB + 100 * BYTES_PER_MB,
      isExpired: false
    })

    const expired = resolveEffectiveStorageEntitlement({
      tier: StorageTier.pro_10gb,
      expiresAt: new Date(now.getTime() - 1000),
      bonusBytes: BigInt(50 * BYTES_PER_MB)
    }, now)
    expect(expired).toMatchObject({
      configuredTier: StorageTier.pro_10gb,
      activeTier: StorageTier.free,
      baseLimitBytes: FREE_STORAGE_QUOTA_BYTES,
      bonusBytes: 50 * BYTES_PER_MB,
      limitBytes: FREE_STORAGE_QUOTA_BYTES + 50 * BYTES_PER_MB,
      isExpired: true
    })
  })

  it('extends same tier and prorates remaining duration when upgrading tiers', () => {
    const startGrant = calculateTierGrantResult({
      currentTier: StorageTier.free,
      currentExpiresAt: null,
      targetTier: StorageTier.basic_2gb,
      durationDays: 30,
      now
    })
    expect(startGrant.nextTier).toBe(StorageTier.basic_2gb)
    expect(startGrant.nextExpiresAt.getTime()).toBe(now.getTime() + 30 * DAY_MS)
    expect(startGrant.isUpgrade).toBe(false)

    const renewed = calculateTierGrantResult({
      currentTier: StorageTier.basic_2gb,
      currentExpiresAt: new Date(now.getTime() + 10 * DAY_MS),
      targetTier: StorageTier.basic_2gb,
      durationDays: 30,
      now
    })
    expect(renewed.nextExpiresAt.getTime()).toBe(now.getTime() + 40 * DAY_MS)
    expect(renewed.isUpgrade).toBe(false)

    // 30 days of basic_2gb (600 cents/mo) -> plus_5gb (1200 cents/mo) converts to 15 days + 30 days = 45 days.
    const upgraded = calculateTierGrantResult({
      currentTier: StorageTier.basic_2gb,
      currentExpiresAt: new Date(now.getTime() + 30 * DAY_MS),
      targetTier: StorageTier.plus_5gb,
      durationDays: 30,
      now
    })
    expect(upgraded.nextTier).toBe(StorageTier.plus_5gb)
    expect(upgraded.isUpgrade).toBe(true)
    expect(upgraded.convertedRemainingMs).toBe(15 * DAY_MS)
    expect(upgraded.nextExpiresAt.getTime()).toBe(now.getTime() + 45 * DAY_MS)

    expect(() => calculateTierGrantResult({
      currentTier: StorageTier.pro_10gb,
      currentExpiresAt: new Date(now.getTime() + 10 * DAY_MS),
      targetTier: StorageTier.basic_2gb,
      durationDays: 30,
      now
    })).toThrow(BadRequestException)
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
          _sum: { storageBytes: FREE_STORAGE_QUOTA_BYTES - 100, size: FREE_STORAGE_QUOTA_BYTES - 100 },
          _count: { _all: 10 }
        })
      }
    } as unknown as PrismaService

    const service = new StorageQuotaService(prisma)

    await expect(service.assertCanUpload('hh-1', 100)).resolves.toMatchObject({
      usedBytes: FREE_STORAGE_QUOTA_BYTES - 100,
      limitBytes: FREE_STORAGE_QUOTA_BYTES,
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
        usedBytes: FREE_STORAGE_QUOTA_BYTES - 100,
        limitBytes: FREE_STORAGE_QUOTA_BYTES,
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

    let currentUsedBytes = FREE_STORAGE_QUOTA_BYTES - 300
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

  it('adjusts household storage quota and logs history', async () => {
    const now = new Date('2026-12-06T00:00:00.000Z')
    const savedQuota = {
      tier: StorageTier.basic_2gb,
      expiresAt: new Date(now.getTime() + 30 * DAY_MS),
      bonusBytes: BigInt(100 * BYTES_PER_MB)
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
      mode: 'grant',
      tier: StorageTier.basic_2gb,
      durationDays: 30,
      bonusBytes: 100 * BYTES_PER_MB,
      note: '测试开通',
      now
    })

    expect(logCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        householdId: 'hh-1',
        actorUserId: 'admin-1',
        reason: StorageQuotaChangeReason.admin_adjust,
        fromTier: StorageTier.free,
        toTier: StorageTier.basic_2gb,
        note: '测试开通'
      })
    }))
    expect(result.summary).toMatchObject({
      tier: StorageTier.basic_2gb,
      limitBytes: 2 * BYTES_PER_GB + 100 * BYTES_PER_MB,
      bonusBytes: 100 * BYTES_PER_MB
    })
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
