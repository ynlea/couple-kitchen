import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { HouseholdRole } from '@prisma/client'
import { AdminAuthService } from '../src/admin/admin-auth.service'
import { AdminCredentialService } from '../src/auth/admin-credential.service'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { HouseholdsService } from '../src/households/households.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('Web admin authentication', () => {
  it('hashes and verifies admin credentials without storing plaintext', () => {
    const service = new AdminCredentialService()
    const hash = service.hashCredential('123456')

    expect(hash).not.toContain('123456')
    expect(service.verifyCredential('123456', hash)).toBe(true)
    expect(service.verifyCredential('000000', hash)).toBe(false)
  })

  it('allows only household owners to set Web admin credentials', async () => {
    const credentialService = {
      hashCredential: jest.fn().mockReturnValue('hashed-credential')
    } as unknown as AdminCredentialService
    const prisma = {
      household: {
        update: jest.fn().mockResolvedValue({
          adminCredentialUpdatedAt: new Date('2026-07-05T06:00:00.000Z')
        })
      }
    } as unknown as PrismaService
    const currentSessionService = {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.owner
      })
    } as unknown as CurrentSessionService
    const service = new HouseholdsService(prisma, currentSessionService, credentialService)

    const result = await service.setAdminCredential('user-1', '123456')

    expect(result.updatedAt).toBe('2026-07-05T06:00:00.000Z')
    expect(prisma.household.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'household-1' },
      data: expect.objectContaining({
        adminCredentialHash: 'hashed-credential'
      })
    }))
  })

  it('rejects non-owner Web admin credential reset', async () => {
    const service = new HouseholdsService({} as PrismaService, {
      getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
        householdId: 'household-1',
        role: HouseholdRole.member
      })
    } as unknown as CurrentSessionService)

    await expect(service.setAdminCredential('user-2', '123456'))
      .rejects.toBeInstanceOf(ForbiddenException)
  })

  it('logs in with invite code plus admin credential', async () => {
    const credentialService = {
      verifyCredential: jest.fn().mockReturnValue(true)
    } as unknown as AdminCredentialService
    const jwtTokenService = {
      signWebAdminToken: jest.fn().mockReturnValue('admin-token')
    } as unknown as JwtTokenService
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123',
          adminCredentialHash: 'hashed-credential'
        })
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, credentialService, jwtTokenService)

    const result = await service.login({
      inviteCode: 'ABC123',
      credential: '123456'
    })

    expect(result).toEqual({
      accessToken: 'admin-token',
      household: {
        id: 'household-1',
        name: 'Our Home',
        inviteCode: 'ABC123'
      }
    })
    expect(jwtTokenService.signWebAdminToken).toHaveBeenCalledWith({
      householdId: 'household-1'
    })
  })

  it('rejects invalid Web admin credentials', async () => {
    const service = new AdminAuthService({
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          name: 'Our Home',
          inviteCode: 'ABC123',
          adminCredentialHash: 'hashed-credential'
        })
      }
    } as unknown as PrismaService, {
      verifyCredential: jest.fn().mockReturnValue(false)
    } as unknown as AdminCredentialService, {} as JwtTokenService)

    await expect(service.login({
      inviteCode: 'ABC123',
      credential: 'wrong'
    })).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('changes Web admin credential after verifying the current credential', async () => {
    const credentialService = {
      verifyCredential: jest.fn().mockReturnValue(true),
      hashCredential: jest.fn().mockReturnValue('next-hash')
    } as unknown as AdminCredentialService
    const prisma = {
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          adminCredentialHash: 'current-hash'
        }),
        update: jest.fn().mockResolvedValue({
          adminCredentialUpdatedAt: new Date('2026-07-05T08:00:00.000Z')
        })
      }
    } as unknown as PrismaService
    const service = new AdminAuthService(prisma, credentialService, {} as JwtTokenService)

    const result = await service.changeCredential('household-1', {
      currentCredential: '123456',
      nextCredential: '654321'
    })

    expect(result).toEqual({
      updatedAt: '2026-07-05T08:00:00.000Z'
    })
    expect(credentialService.verifyCredential).toHaveBeenCalledWith('123456', 'current-hash')
    expect(prisma.household.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'household-1' },
      data: expect.objectContaining({
        adminCredentialHash: 'next-hash'
      })
    }))
  })

  it('rejects Web admin credential changes with an invalid current credential', async () => {
    const service = new AdminAuthService({
      household: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'household-1',
          adminCredentialHash: 'current-hash'
        })
      }
    } as unknown as PrismaService, {
      verifyCredential: jest.fn().mockReturnValue(false)
    } as unknown as AdminCredentialService, {} as JwtTokenService)

    await expect(service.changeCredential('household-1', {
      currentCredential: 'wrong',
      nextCredential: '654321'
    })).rejects.toBeInstanceOf(UnauthorizedException)
  })
})
