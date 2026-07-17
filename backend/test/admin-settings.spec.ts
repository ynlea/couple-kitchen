import { BadRequestException } from '@nestjs/common'
import { PlatformRole } from '@prisma/client'
import { AdminSettingsController } from '../src/admin/admin-settings.controller'
import { AuthService } from '../src/auth/auth.service'
import { EmailAccountService } from '../src/auth/email-account.service'
import { NotificationPreferencesService } from '../src/notifications/notification-preferences.service'

describe('AdminSettingsController', () => {
  const admin = {
    id: 'user-1',
    householdId: 'household-1',
    platformRole: PlatformRole.none,
    nickname: 'Owner',
    avatarUrl: null,
    email: 'owner@example.com',
  } as const

  function createController() {
    const authService = {
      updateProfile: jest.fn().mockResolvedValue({ user: {}, household: {} }),
    } as unknown as AuthService
    const emailAccountService = {
      sendBindEmailCode: jest.fn().mockResolvedValue({ expiresInSeconds: 300 }),
      confirmBindEmail: jest.fn().mockResolvedValue({
        email: 'new@example.com',
        emailVerifiedAt: '2026-07-16T00:00:00.000Z',
      }),
      sendResetPasswordCode: jest
        .fn()
        .mockResolvedValue({ expiresInSeconds: 300 }),
      resetPassword: jest.fn().mockResolvedValue({ updated: true }),
    } as unknown as EmailAccountService
    const preferences = {
      getPreferences: jest.fn().mockResolvedValue({ grants: [] }),
    } as unknown as NotificationPreferencesService

    return {
      controller: new AdminSettingsController(
        authService,
        emailAccountService,
        preferences,
      ),
      authService,
      emailAccountService,
      preferences,
    }
  }

  it('updates only the authenticated web user profile', async () => {
    const { controller, authService } = createController()

    await controller.updateProfile(admin, { nickname: 'New name' })

    expect(authService.updateProfile).toHaveBeenCalledWith('user-1', {
      nickname: 'New name',
    })
  })

  it('binds email and changes password through the authenticated user identity', async () => {
    const { controller, emailAccountService } = createController()

    await controller.sendBindEmailCode(admin, { email: 'new@example.com' })
    await controller.confirmBindEmail(admin, {
      email: 'new@example.com',
      code: '123456',
      password: 'secret-pass',
    })
    await controller.sendPasswordCode(admin)
    await controller.resetPassword(admin, {
      code: '654321',
      password: 'next-secret',
    })

    expect(emailAccountService.sendBindEmailCode).toHaveBeenCalledWith(
      'user-1',
      'new@example.com',
    )
    expect(emailAccountService.confirmBindEmail).toHaveBeenCalledWith(
      'user-1',
      'new@example.com',
      '123456',
      'secret-pass',
    )
    expect(emailAccountService.sendResetPasswordCode).toHaveBeenCalledWith(
      'owner@example.com',
    )
    expect(emailAccountService.resetPassword).toHaveBeenCalledWith(
      'owner@example.com',
      '654321',
      'next-secret',
    )
  })

  it('rejects password changes before an email is bound', () => {
    const { controller } = createController()
    const unboundAdmin = { ...admin, email: null }

    expect(() => controller.sendPasswordCode(unboundAdmin)).toThrow(
      BadRequestException,
    )
    expect(() =>
      controller.resetPassword(unboundAdmin, {
        code: '123456',
        password: 'secret-pass',
      }),
    ).toThrow(BadRequestException)
  })

  it('reads subscription grants for the authenticated web user', async () => {
    const { controller, preferences } = createController()

    await controller.getNotificationPreferences(admin)

    expect(preferences.getPreferences).toHaveBeenCalledWith('user-1')
  })
})
