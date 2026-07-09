import { BadRequestException, NotFoundException } from '@nestjs/common'
import { HealthCycleFlowLevel, HealthCycleMode, HealthCyclePeriodSource, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { PrismaService } from '../src/prisma/prisma.service'

describe('HealthCycleService', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  it.each(['owner', 'member'] as const)('allows %s to write a quick daily log for the current household', async role => {
    const prisma = {
      healthCycleDailyLog: {
        upsert: jest.fn().mockResolvedValue(createDailyLog({
          flowLevel: HealthCycleFlowLevel.light,
          painLevel: 3,
          symptoms: ['cramps']
        }))
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService(role))

    const result = await service.quickUpsertDailyLog('user-1', {
      logDate: '2026-07-09',
      flowLevel: HealthCycleFlowLevel.light,
      painLevel: 3,
      symptoms: ['cramps']
    })

    expect(result).toEqual(expect.objectContaining({
      logDate: '2026-07-09',
      flowLevel: HealthCycleFlowLevel.light,
      painLevel: 3,
      symptoms: ['cramps']
    }))
    expect(prisma.healthCycleDailyLog.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId_logDate: {
          householdId: 'household-1',
          logDate: new Date('2026-07-09T00:00:00.000Z')
        }
      },
      create: expect.objectContaining({
        householdId: 'household-1',
        lastUpdatedByUserId: 'user-1'
      }),
      update: expect.objectContaining({
        lastUpdatedByUserId: 'user-1'
      })
    }))
  })

  it('rejects an empty quick daily log payload before writing', async () => {
    const prisma = {
      healthCycleDailyLog: {
        upsert: jest.fn()
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    await expect(service.quickUpsertDailyLog('user-1', {
      logDate: '2026-07-09'
    })).rejects.toBeInstanceOf(BadRequestException)
    expect(prisma.healthCycleDailyLog.upsert).not.toHaveBeenCalled()
  })

  it('creates period records in the current household and records the last editor', async () => {
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        create: jest.fn().mockResolvedValue(createPeriod({
          startDate: new Date('2026-07-01T00:00:00.000Z'),
          endDate: new Date('2026-07-05T00:00:00.000Z')
        }))
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    const result = await service.createPeriod('user-1', {
      startDate: '2026-07-01',
      endDate: '2026-07-05',
      cycleDays: 30,
      note: 'first record'
    })

    expect(result).toEqual(expect.objectContaining({
      startDate: '2026-07-01',
      endDate: '2026-07-05',
      cycleDays: 30,
      periodDays: 5
    }))
    expect(prisma.healthCyclePeriod.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        householdId: 'household-1',
        startDate: new Date('2026-07-01T00:00:00.000Z'),
        endDate: new Date('2026-07-05T00:00:00.000Z'),
        lastUpdatedByUserId: 'user-1'
      })
    })
  })

  it('allows a member to correct a current-household period record', async () => {
    const prisma = {
      healthCyclePeriod: {
        findFirst: jest.fn().mockResolvedValue(createPeriod()),
        update: jest.fn().mockResolvedValue(createPeriod({
          endDate: new Date('2026-07-06T00:00:00.000Z'),
          periodDays: 6,
          note: 'corrected'
        }))
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    const result = await service.updatePeriod('user-1', 'period-1', {
      endDate: '2026-07-06',
      periodDays: 6,
      note: 'corrected'
    })

    expect(result).toEqual(expect.objectContaining({
      id: 'period-1',
      endDate: '2026-07-06',
      periodDays: 6,
      note: 'corrected'
    }))
    expect(prisma.healthCyclePeriod.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'period-1',
        householdId: 'household-1'
      }
    })
    expect(prisma.healthCyclePeriod.update).toHaveBeenCalledWith({
      where: { id: 'period-1' },
      data: expect.objectContaining({
        lastUpdatedByUserId: 'user-1',
        endDate: new Date('2026-07-06T00:00:00.000Z')
      })
    })
  })

  it('does not update a period outside the current household', async () => {
    const prisma = {
      healthCyclePeriod: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn()
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    await expect(service.updatePeriod('user-1', 'period-other', {
      endDate: '2026-07-06'
    })).rejects.toBeInstanceOf(NotFoundException)
    expect(prisma.healthCyclePeriod.update).not.toHaveBeenCalled()
  })

  it('allows a member to update shared household settings', async () => {
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings()),
        update: jest.fn().mockResolvedValue(createSettings({
          averageCycleDays: 30,
          averagePeriodDays: 6,
          smartPredictionEnabled: false
        }))
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    const result = await service.updateSettings('user-1', {
      averageCycleDays: 30,
      averagePeriodDays: 6,
      smartPredictionEnabled: false
    })

    expect(result).toEqual(expect.objectContaining({
      averageCycleDays: 30,
      averagePeriodDays: 6,
      smartPredictionEnabled: false
    }))
    expect(prisma.healthCycleSettings.update).toHaveBeenCalledWith({
      where: { householdId: 'household-1' },
      data: expect.objectContaining({
        averageCycleDays: 30,
        averagePeriodDays: 6,
        smartPredictionEnabled: false,
        lastUpdatedByUser: {
          connect: { id: 'user-1' }
        }
      })
    })
  })

  it('returns an empty/default daily briefing without period records', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([])
      },
      healthCycleDailyLog: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null)
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getDailyBriefing('user-1')

    expect(result.date).toBe('2026-07-09')
    expect(result.summary).toEqual(expect.objectContaining({
      mode: HealthCycleMode.period,
      cycleDay: null,
      nextPeriodStart: null,
      confidenceLevel: 'low'
    }))
    expect(result.recording).toEqual(expect.objectContaining({
      todayRecorded: false,
      quickLogEndpoint: '/api/v1/health-cycle/daily-logs/quick',
      fullLogEndpoint: '/api/v1/health-cycle/daily-logs/2026-07-09'
    }))
    expect(result.primaryReminder).toEqual(expect.objectContaining({
      type: 'daily_log'
    }))
  })

  it('builds manual forecast previews without querying or writing household data', async () => {
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn()
      },
      healthCyclePeriod: {
        findMany: jest.fn()
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getForecast('user-1', {
      startDate: '2026-07-01',
      cycleDays: 30,
      periodDays: 5
    })

    expect(result).toEqual(expect.objectContaining({
      source: 'manual_preview',
      nextPeriodStart: '2026-07-31',
      nextPeriodEnd: '2026-08-04',
      ovulationDate: '2026-07-17',
      confidence: 0.5
    }))
    expect(prisma.healthCycleSettings.findUnique).not.toHaveBeenCalled()
    expect(prisma.healthCyclePeriod.findMany).not.toHaveBeenCalled()
  })
})

function createSessionService (role: 'owner' | 'member') {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role
    })
  } as unknown as CurrentSessionService
}

function createSettings (overrides: Partial<ReturnType<typeof createSettingsRecord>> = {}) {
  return {
    ...createSettingsRecord(),
    ...overrides
  }
}

function createSettingsRecord () {
  return {
    id: 'settings-1',
    householdId: 'household-1',
    mode: HealthCycleMode.period,
    timezone: 'Asia/Shanghai',
    averageCycleDays: 28,
    averagePeriodDays: 5,
    smartPredictionEnabled: true,
    reminders: {
      periodStartEnabled: true,
      periodStartOffsetDays: 1,
      ovulationEnabled: true,
      ovulationOffsetDays: 0,
      fertileWindowEnabled: true,
      delayedEnabled: true,
      dailySummaryEnabled: true,
      quietHours: {
        start: '22:00',
        end: '08:00'
      }
    },
    lastUpdatedByUserId: 'user-1',
    createdAt: new Date('2026-07-01T09:00:00.000Z'),
    updatedAt: new Date('2026-07-01T09:00:00.000Z')
  }
}

function createPeriod (overrides: Partial<ReturnType<typeof createPeriodRecord>> = {}) {
  return {
    ...createPeriodRecord(),
    ...overrides
  }
}

function createPeriodRecord () {
  return {
    id: 'period-1',
    householdId: 'household-1',
    startDate: new Date('2026-07-01T00:00:00.000Z'),
    endDate: new Date('2026-07-05T00:00:00.000Z'),
    cycleDays: 30,
    periodDays: 5,
    note: 'first record',
    source: HealthCyclePeriodSource.manual,
    lastUpdatedByUserId: 'user-1',
    createdAt: new Date('2026-07-01T09:00:00.000Z'),
    updatedAt: new Date('2026-07-01T09:00:00.000Z')
  }
}

function createDailyLog (overrides: Partial<ReturnType<typeof createDailyLogRecord>> = {}) {
  return {
    ...createDailyLogRecord(),
    ...overrides
  }
}

function createDailyLogRecord () {
  return {
    id: 'log-1',
    householdId: 'household-1',
    logDate: new Date('2026-07-09T00:00:00.000Z'),
    flowLevel: HealthCycleFlowLevel.light,
    painLevel: 3,
    mood: 'tired',
    symptoms: ['cramps'],
    dischargeType: null,
    sexualActivity: null,
    bbt: null,
    weight: new Prisma.Decimal(52.3),
    note: null,
    lastUpdatedByUserId: 'user-1',
    createdAt: new Date('2026-07-09T09:00:00.000Z'),
    updatedAt: new Date('2026-07-09T10:00:00.000Z')
  }
}
