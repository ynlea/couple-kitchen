import { BadRequestException } from '@nestjs/common'
import { Buffer } from 'buffer'
import sharp from 'sharp'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService, type UploadedReviewPhoto } from '../src/uploads/uploads.service'
import { MAX_UPLOAD_SIZE_BYTES } from '../src/uploads/upload-limits'
import { generateImageVariants, getVariantObjectKey } from '../src/uploads/image-variants'

interface UploadsServiceTestOverrides {
  putObject: (objectKey: string, file: UploadedReviewPhoto) => Promise<void>
  deleteObjectsBestEffort: (objectKeys: string[]) => Promise<void>
  getPublicUrl: (objectKey: string) => string
  s3Client: { send: jest.Mock }
}

describe('UploadsService', () => {
  it('rejects missing review photo files', async () => {
    const service = new UploadsService({} as PrismaService, createSessionService())

    await expect(service.uploadDishReviewPhoto('user-1', undefined))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects non-image review photo uploads', async () => {
    const service = new UploadsService({} as PrismaService, createSessionService())

    await expect(service.uploadDishReviewPhoto('user-1', {
      buffer: Buffer.from('not an image'),
      mimetype: 'text/plain',
      originalname: 'note.txt',
      size: 12
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects corrupt image bytes before writing objects', async () => {
    const service = new UploadsService({} as PrismaService, createSessionService())

    await expect(service.uploadDishReviewPhoto('user-1', {
      buffer: Buffer.from('not-decodable'),
      mimetype: 'image/png',
      originalname: 'broken.png',
      size: 13
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects missing avatar files', async () => {
    const service = new UploadsService({} as PrismaService, createSessionService())

    await expect(service.uploadAvatar('user-1', undefined))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('allows household objects and immutable theme-pack assets through the public reader', async () => {
    const body = Buffer.from('public-object')
    const send = jest.fn().mockResolvedValue({
      Body: { transformToByteArray: async () => body },
      ContentType: 'application/octet-stream',
      ContentLength: body.length
    })
    const service = new UploadsService({} as PrismaService, createSessionService())
    const overrides = service as unknown as UploadsServiceTestOverrides
    overrides.s3Client = { send }

    await expect(service.getPublicObject('households/h1/avatars/photo.png'))
      .resolves.toMatchObject({ size: body.length })
    await expect(service.getPublicObject('theme-packs/warm-cream/2026.07.16.1/manifest.json'))
      .resolves.toMatchObject({ size: body.length })
    await expect(service.getPublicObject('theme-packs/warm-cream/2026.07.16.1/icons/menu.png'))
      .resolves.toMatchObject({ size: body.length })

    expect(send).toHaveBeenCalledTimes(3)
  })

  it('rejects arbitrary or malformed public theme-pack object keys', async () => {
    const send = jest.fn()
    const service = new UploadsService({} as PrismaService, createSessionService())
    const overrides = service as unknown as UploadsServiceTestOverrides
    overrides.s3Client = { send }

    const invalidKeys = [
      'theme-packs/warm-cream/2026.07.16.1/private.txt',
      'theme-packs/Warm-Cream/2026.07.16.1/manifest.json',
      'theme-packs/warm-cream/2026.07.16.1/icons/menu.svg',
      'theme-packs/warm-cream/../manifest.json',
      'private/config.json'
    ]

    for (const objectKey of invalidKeys) {
      await expect(service.getPublicObject(objectKey)).rejects.toBeInstanceOf(BadRequestException)
    }
    expect(send).not.toHaveBeenCalled()
  })

  it('stores medicine images under the household medicine-images folder', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 8,
        height: 6,
        channels: 4,
        background: { r: 245, g: 190, b: 210, alpha: 1 }
      }
    }).png().toBuffer()
    const putObject = jest.fn().mockResolvedValue(undefined)
    const create = jest.fn().mockImplementation((input: {
      data: {
        bucket: string
        objectKey: string
        contentType: string
        size: number
      }
    }) => Promise.resolve({
      id: 'upload-1',
      bucket: input.data.bucket,
      objectKey: input.data.objectKey,
      contentType: input.data.contentType,
      size: input.data.size,
      createdAt: new Date('2026-07-13T00:00:00.000Z')
    }))
    const service = new UploadsService(
      { uploadedObject: { create } } as unknown as PrismaService,
      createSessionService()
    )
    const serviceOverrides = service as unknown as UploadsServiceTestOverrides
    serviceOverrides.putObject = putObject
    serviceOverrides.getPublicUrl = (objectKey: string) => `https://assets.example/${objectKey}`

    const result = await service.uploadMedicineImage('user-1', {
      buffer: pngBuffer,
      mimetype: 'image/png',
      originalname: 'medicine.png',
      size: pngBuffer.length
    })

    expect(putObject).toHaveBeenCalledWith(
      expect.stringContaining('/medicine-images/'),
      expect.objectContaining({ mimetype: 'image/png' })
    )
    expect(putObject).toHaveBeenCalledTimes(3)
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        householdId: 'household-1',
        ownerUserId: 'user-1',
        objectKey: expect.stringContaining('/medicine-images/'),
        contentType: 'image/png'
      })
    }))
    expect(result.url).toContain('/medicine-images/')
  })

  it('accepts WeChat avatar uploads with octet-stream mime by sniffing jpeg magic bytes', async () => {
    const jpegBuffer = await sharp({
      create: {
        width: 4,
        height: 4,
        channels: 3,
        background: { r: 255, g: 255, b: 255 }
      }
    }).jpeg().toBuffer()
    const putObject = jest.fn().mockResolvedValue(undefined)
    const create = jest.fn().mockResolvedValue({
      id: 'upload-1',
      bucket: 'couple-meal',
      objectKey: 'households/household-1/avatars/2026-07/file.jpg',
      contentType: 'image/jpeg',
      size: jpegBuffer.length,
      createdAt: new Date('2026-07-11T00:00:00.000Z')
    })

    const service = new UploadsService(
      { uploadedObject: { create } } as unknown as PrismaService,
      createSessionService()
    )

    // Skip real S3 by stubbing private helpers used in the upload path.
    const serviceOverrides = service as unknown as UploadsServiceTestOverrides
    serviceOverrides.putObject = putObject
    serviceOverrides.getPublicUrl = (objectKey: string) => `https://assets.example/${objectKey}`

    const result = await service.uploadAvatar('user-1', {
      buffer: jpegBuffer,
      mimetype: 'application/octet-stream',
      originalname: 'wxfile://tmp_avatar',
      size: jpegBuffer.length
    })

    expect(putObject).toHaveBeenCalled()
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        contentType: 'image/jpeg'
      })
    }))
    expect(result.contentType).toBe('image/jpeg')
    expect(result.url).toContain('/avatars/')
  })

  it('generates deterministic webp variants without enlarging small inputs', async () => {
    const source = await sharp({
      create: {
        width: 12,
        height: 8,
        channels: 4,
        background: { r: 20, g: 40, b: 80, alpha: 1 }
      }
    }).png().toBuffer()

    const variants = await generateImageVariants(source)

    expect(variants).toHaveLength(2)
    expect(variants.map(item => item.variant)).toEqual(['thumbnail', 'display'])
    expect(variants.every(item => item.contentType === 'image/webp')).toBe(true)
    expect(getVariantObjectKey('households/h1/avatars/photo.png', 'thumbnail'))
      .toBe('households/h1/avatars/photo.png.thumbnail.webp')
    expect(variants.every(item => item.buffer.subarray(0, 4).toString('ascii') === 'RIFF')).toBe(true)
  })

  it('caps thumbnail variants at 512x512', async () => {
    const source = await sharp({
      create: {
        width: 1200,
        height: 900,
        channels: 3,
        background: { r: 200, g: 120, b: 40 }
      }
    }).jpeg().toBuffer()

    const variants = await generateImageVariants(source)
    const thumbnail = variants.find(item => item.variant === 'thumbnail')
    const metadata = await sharp(thumbnail!.buffer).metadata()

    expect(metadata.width).toBeLessThanOrEqual(512)
    expect(metadata.height).toBeLessThanOrEqual(512)
    expect(metadata.format).toBe('webp')
  })

  it('rejects uploads larger than the 10MB limit', async () => {
    const source = await createPngBuffer()
    const service = new UploadsService(
      { uploadedObject: { create: jest.fn() } } as unknown as PrismaService,
      createSessionService()
    )

    await expect(service.uploadMedicineImage('user-1', {
      buffer: source,
      mimetype: 'image/png',
      originalname: 'medicine.png',
      size: MAX_UPLOAD_SIZE_BYTES + 1
    })).rejects.toThrow(BadRequestException)
  })

  it('cleans original and variant keys when a variant upload fails', async () => {
    const source = await createPngBuffer()
    const putObject = jest.fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('variant upload failed'))
    const cleanup = jest.fn().mockResolvedValue(undefined)
    const create = jest.fn()
    const service = new UploadsService(
      { uploadedObject: { create } } as unknown as PrismaService,
      createSessionService()
    )
    const overrides = service as unknown as UploadsServiceTestOverrides
    overrides.putObject = putObject
    overrides.deleteObjectsBestEffort = cleanup

    await expect(service.uploadDishReviewPhoto('user-1', {
      buffer: source,
      mimetype: 'image/png',
      originalname: 'review.png',
      size: source.length
    })).rejects.toThrow('variant upload failed')

    expect(create).not.toHaveBeenCalled()
    expect(cleanup).toHaveBeenCalledWith([
      expect.stringMatching(/\.png$/),
      expect.stringMatching(/\.png\.thumbnail\.webp$/),
      expect.stringMatching(/\.png\.display\.webp$/)
    ])
  })

  it('cleans uploaded keys when the database record cannot be created', async () => {
    const source = await createPngBuffer()
    const cleanup = jest.fn().mockResolvedValue(undefined)
    const service = new UploadsService(
      { uploadedObject: { create: jest.fn().mockRejectedValue(new Error('database failed')) } } as unknown as PrismaService,
      createSessionService()
    )
    const overrides = service as unknown as UploadsServiceTestOverrides
    overrides.putObject = jest.fn().mockResolvedValue(undefined)
    overrides.deleteObjectsBestEffort = cleanup

    await expect(service.uploadDishReviewPhoto('user-1', {
      buffer: source,
      mimetype: 'image/png',
      originalname: 'review.png',
      size: source.length
    })).rejects.toThrow('database failed')

    expect(cleanup).toHaveBeenCalledTimes(1)
  })
})

async function createPngBuffer () {
  return sharp({
    create: {
      width: 8,
      height: 6,
      channels: 4,
      background: { r: 245, g: 190, b: 210, alpha: 1 }
    }
  }).png().toBuffer()
}

function createSessionService () {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner'
    })
  } as unknown as CurrentSessionService
}
