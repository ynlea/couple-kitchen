import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { EmailVerificationPurpose } from '@prisma/client'
import { MODULE_METADATA } from '@nestjs/common/constants'
import { APP_GUARD } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import { Throttle } from '@nestjs/throttler'
import { AdminAuthService } from '../src/admin/admin-auth.service'
import { AppModule } from '../src/app.module'
import { AuthController } from '../src/auth/auth.controller'
import { EmailAccountService } from '../src/auth/email-account.service'
import { PasswordService } from '../src/auth/password.service'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { AppThrottlerGuard } from '../src/common/throttling/app-throttler.guard'
import { AttemptStore } from '../src/common/throttling/attempt.store'
import { OpenApiThrottlerGuard } from '../src/common/throttling/open-api-throttler.guard'
import {
  EMAIL_CODE_LOCK_ERROR_MESSAGE,
  LOGIN_LOCK_ERROR_MESSAGE,
  THROTTLER_NAME,
  authRouteThrottle,
  resolveAbuseProtectionConfig
} from '../src/common/throttling/throttling.constants'
import { PrismaService } from '../src/prisma/prisma.service'
import { AdminAuthController } from '../src/admin/admin-auth.controller'

describe('Abuse protection', () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  it('registers AppThrottlerGuard as a global APP_GUARD and compiles AppModule', async () => {
    const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, AppModule) as Array<{
      provide?: unknown
      useClass?: unknown
    }>
    expect(providers.some(provider =>
      provider?.provide === APP_GUARD && provider?.useClass === AppThrottlerGuard
    )).toBe(true)

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile()

    expect(moduleRef.get(AppThrottlerGuard)).toBeInstanceOf(AppThrottlerGuard)
    expect(moduleRef.get(AttemptStore)).toBeInstanceOf(AttemptStore)

    await moduleRef.close()
  })

  it('exposes couple-friendly default throttle and lockout config', () => {
    delete process.env.THROTTLE_DEFAULT_LIMIT
    delete process.env.THROTTLE_AUTH_LIMIT
    delete process.env.THROTTLE_OPENAPI_LIMIT
    delete process.env.LOGIN_MAX_FAILURES
    delete process.env.EMAIL_CODE_MAX_FAILURES

    expect(resolveAbuseProtectionConfig()).toEqual({
      default: { ttl: 60_000, limit: 120 },
      auth: { ttl: 60_000, limit: 10 },
      openapi: { ttl: 60_000, limit: 60 },
      login: { maxFailures: 5, lockTtlMs: 900_000 },
      emailCode: { maxFailures: 5, lockTtlMs: 900_000 }
    })
  })

  it('marks sensitive auth routes with the auth throttler metadata', () => {
    const controller = AuthController.prototype
    const methods = [
      'login',
      'sendBindEmailCode',
      'confirmBindEmail',
      'sendResetPasswordCode',
      'resetPassword',
      'sendRegisterCode',
      'registerWithEmail'
    ] as const

    for (const method of methods) {
      const limit = Reflect.getMetadata(
        `THROTTLER:LIMIT${THROTTLER_NAME.AUTH}`,
        controller[method]
      )
      expect(limit).toBeDefined()
    }

    const adminController = AdminAuthController.prototype
    for (const method of ['loginWithEmail', 'mockLogin', 'createLoginTicket'] as const) {
      const limit = Reflect.getMetadata(
        `THROTTLER:LIMIT${THROTTLER_NAME.AUTH}`,
        adminController[method]
      )
      expect(limit).toBeDefined()
    }

    // QR ticket polling must not use the strict auth bucket.
    expect(
      Reflect.getMetadata(
        `THROTTLER:LIMIT${THROTTLER_NAME.AUTH}`,
        adminController.getLoginTicketStatus
      )
    ).toBeUndefined()
  })

  it('tracks authenticated OpenAPI keyId before user/IP', async () => {
    const guard = Object.create(AppThrottlerGuard.prototype) as AppThrottlerGuard & {
      getTracker: (req: {
        currentOpenClient?: { keyId?: string }
        currentUser?: { id?: string }
        ip?: string
      }) => Promise<string>
    }
    const tracker = await guard.getTracker({
      currentOpenClient: { keyId: 'key-abc' },
      currentUser: { id: 'user-1' },
      ip: '1.2.3.4'
    })
    expect(tracker).toBe('openapi:key-abc')
  })

  it('locks email login after consecutive failures and clears on success', async () => {
    process.env.LOGIN_MAX_FAILURES = '3'
    process.env.LOGIN_LOCK_TTL_MS = '60000'
    const passwordService = new PasswordService()
    const attemptStore = new AttemptStore()
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          wechatOpenid: 'openid-1',
          nickname: 'Owner',
          avatarUrl: null,
          email: 'owner@example.com',
          passwordHash: passwordService.hashPassword('secret-pass'),
          platformRole: 'none',
          webLoginDisabledAt: null
        })
      },
      householdMember: {
        findFirst: jest.fn().mockResolvedValue({
          role: 'owner',
          household: {
            id: 'household-1',
            name: 'Our Home',
            inviteCode: 'ABC123'
          }
        })
      }
    } as unknown as PrismaService
    const jwtTokenService = {
      signWebUserToken: jest.fn().mockReturnValue('web-token')
    } as unknown as JwtTokenService
    const service = new AdminAuthService(
      prisma,
      jwtTokenService,
      passwordService,
      attemptStore
    )

    for (let i = 0; i < 2; i++) {
      await expect(service.loginWithEmail({
        email: 'owner@example.com',
        password: 'wrong'
      })).rejects.toBeInstanceOf(UnauthorizedException)
    }

    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'wrong'
    })).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
      message: LOGIN_LOCK_ERROR_MESSAGE
    })

    // Locked even with the correct password.
    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'secret-pass'
    })).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS
    })

    attemptStore.clear('login-fail:owner@example.com')
    await expect(service.loginWithEmail({
      email: 'owner@example.com',
      password: 'secret-pass'
    })).resolves.toEqual(expect.objectContaining({
      accessToken: 'web-token'
    }))
  })

  it('caps wrong email verification-code attempts', async () => {
    process.env.EMAIL_CODE_MAX_FAILURES = '3'
    process.env.EMAIL_CODE_LOCK_TTL_MS = '60000'
    const attemptStore = new AttemptStore()
    const prisma = {
      emailVerificationCode: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'code-1',
            codeHash: 'deadbeef'
          }
        ]),
        update: jest.fn()
      }
    } as unknown as PrismaService
    const service = new EmailAccountService(
      prisma,
      new PasswordService(),
      { createNumericCode: () => '123456' } as never,
      attemptStore
    )

    const consume = () => (
      service as unknown as {
        consumeCode: (input: {
          email: string
          purpose: EmailVerificationPurpose
          code: string
        }) => Promise<void>
      }
    ).consumeCode({
      email: 'user@example.com',
      purpose: EmailVerificationPurpose.register,
      code: '000000'
    })

    await expect(consume()).rejects.toBeInstanceOf(UnauthorizedException)
    await expect(consume()).rejects.toBeInstanceOf(UnauthorizedException)
    await expect(consume()).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
      message: EMAIL_CODE_LOCK_ERROR_MESSAGE
    })
    await expect(consume()).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS
    })
    expect(prisma.emailVerificationCode.update).not.toHaveBeenCalled()
  })

  it('throttles OpenAPI agent calls by authenticated keyId only', async () => {
    process.env.THROTTLE_OPENAPI_LIMIT = '2'
    process.env.THROTTLE_OPENAPI_TTL_MS = '60000'

    const increments: Array<{ key: string, limit: number }> = []
    const storage = {
      increment: jest.fn(async (key: string, _ttl: number, limit: number) => {
        increments.push({ key, limit })
        const totalHits = increments.filter(item => item.key === key).length
        return {
          totalHits,
          timeToExpire: 60,
          isBlocked: totalHits > limit,
          timeToBlockExpire: 60
        }
      })
    }
    const guard = new OpenApiThrottlerGuard(storage as never)

    const makeContext = (keyId?: string) => ({
      switchToHttp: () => ({
        getRequest: () => ({
          currentOpenClient: keyId ? { keyId } : undefined
        })
      })
    })

    await expect(guard.canActivate(makeContext('key-1') as never)).resolves.toBe(true)
    await expect(guard.canActivate(makeContext('key-1') as never)).resolves.toBe(true)
    await expect(guard.canActivate(makeContext('key-1') as never)).rejects.toBeInstanceOf(HttpException)

    // Missing auth context is a no-op here; OpenApiKeyGuard handles rejection first.
    await expect(guard.canActivate(makeContext(undefined) as never)).resolves.toBe(true)

    // A different verified key uses a separate bucket.
    await expect(guard.canActivate(makeContext('key-2') as never)).resolves.toBe(true)
    expect(increments[0]?.key).not.toEqual(increments[3]?.key)
  })

  it('builds auth route throttle metadata helpers', () => {
    const throttle = authRouteThrottle()
    expect(throttle[THROTTLER_NAME.AUTH]).toBeDefined()
    expect(typeof throttle[THROTTLER_NAME.AUTH].limit).toBe('function')
    // Keep Throttle decorator import wired for compile-time usage checks in controllers.
    expect(Throttle).toBeDefined()
    expect(Reflector).toBeDefined()
  })
})
