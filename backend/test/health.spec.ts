import { Test } from '@nestjs/testing'
import { resetAppVersionCache } from '../src/health/app-version'
import { HealthController } from '../src/health/health.controller'

describe('HealthController', () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
    resetAppVersionCache()
  })

  it('returns service health with package version by default', async () => {
    delete process.env.APP_VERSION
    delete process.env.APP_GIT_SHA
    delete process.env.APP_BUILT_AT
    resetAppVersionCache()

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController]
    }).compile()

    const controller = moduleRef.get(HealthController)
    const body = controller.getHealth()

    expect(body.status).toBe('ok')
    expect(body.service).toBe('couple-meal-backend')
    expect(typeof body.version).toBe('string')
    expect(body.version.length).toBeGreaterThan(0)
  })

  it('prefers APP_VERSION / APP_GIT_SHA / APP_BUILT_AT from env', async () => {
    process.env.APP_VERSION = '9.9.9-test'
    process.env.APP_GIT_SHA = 'abc1234'
    process.env.APP_BUILT_AT = '2026-07-18T00:00:00.000Z'
    resetAppVersionCache()

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController]
    }).compile()

    const controller = moduleRef.get(HealthController)

    expect(controller.getHealth()).toEqual({
      status: 'ok',
      service: 'couple-meal-backend',
      version: '9.9.9-test',
      gitSha: 'abc1234',
      builtAt: '2026-07-18T00:00:00.000Z'
    })
  })
})
