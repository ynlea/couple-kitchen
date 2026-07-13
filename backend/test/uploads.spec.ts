import { BadRequestException } from '@nestjs/common'
import { Buffer } from 'buffer'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService, type UploadedReviewPhoto } from '../src/uploads/uploads.service'

interface UploadsServiceTestOverrides {
  putObject: (objectKey: string, file: UploadedReviewPhoto) => Promise<void>
  getPublicUrl: (objectKey: string) => string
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

  it('rejects missing avatar files', async () => {
    const service = new UploadsService({} as PrismaService, createSessionService())

    await expect(service.uploadAvatar('user-1', undefined))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('stores medicine images under the household medicine-images folder', async () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00])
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
      buffer: pngHeader,
      mimetype: 'image/png',
      originalname: 'medicine.png',
      size: pngHeader.length
    })

    expect(putObject).toHaveBeenCalledWith(
      expect.stringContaining('/medicine-images/'),
      expect.objectContaining({ mimetype: 'image/png' })
    )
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
    const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
    const putObject = jest.fn().mockResolvedValue(undefined)
    const create = jest.fn().mockResolvedValue({
      id: 'upload-1',
      bucket: 'couple-meal',
      objectKey: 'households/household-1/avatars/2026-07/file.jpg',
      contentType: 'image/jpeg',
      size: jpegHeader.length,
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
      buffer: jpegHeader,
      mimetype: 'application/octet-stream',
      originalname: 'wxfile://tmp_avatar',
      size: jpegHeader.length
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
})

function createSessionService () {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner'
    })
  } as unknown as CurrentSessionService
}
