import { BadRequestException } from '@nestjs/common'
import { Buffer } from 'buffer'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { UploadsService } from '../src/uploads/uploads.service'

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
})

function createSessionService () {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner'
    })
  } as unknown as CurrentSessionService
}
