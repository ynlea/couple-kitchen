import { Test } from '@nestjs/testing'
import { HealthController } from '../src/health/health.controller'

describe('HealthController', () => {
  it('returns service health', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController]
    }).compile()

    const controller = moduleRef.get(HealthController)

    expect(controller.getHealth()).toEqual({
      status: 'ok',
      service: 'couple-meal-backend'
    })
  })
})
