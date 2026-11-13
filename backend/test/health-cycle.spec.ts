import { BadRequestException } from '@nestjs/common'
import { readFileSync } from 'node:fs'
import {
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCycleMode,
  HealthCyclePainLevel,
  HealthCyclePeriodSource,
  Prisma
} from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { mapLegacyPainLevelToVNext } from '../src/health-cycle/health-cycle-migration'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { PrismaService } from '../src/prisma/prisma.service'

type SettingsRecord = {
  id: string
  householdId: string
  mode: HealthCycleMode
  timezone: string
  averageCycleDays: number
  averagePeriodDays: number
  smartPredictionEnabled: boolean
  autoFillEnabled: boolean
  reminders: Record<string, unknown>
  lastUpdatedByUserId: string | null
  createdAt: Date
  updatedAt: Date
}

type PeriodRecord = {
  id: string
  householdId: string
  startDate: Date
  endDate: Date | null
  cycleDays: number
  periodDays: number
  note: string | null
  source: HealthCyclePeriodSource
  lastUpdatedByUserId: string | null
  createdAt: Date
  updatedAt: Date
}

type DailyLogRecord = {
  id: string
  householdId: string
  logDate: Date
  flowLevel: HealthCycleFlowLevel | null
  flowColor: HealthCycleFlowColor | null
  painLevel: HealthCyclePainLevel | null
  mood: string | null
  symptoms: string[]
  dischargeType: string | null
  sexualActivity: boolean | null
  bbt: Prisma.Decimal | null
  weight: Prisma.Decimal | null
  note: string | null
  lastUpdatedByUserId: string | null
  createdAt: Date
  updatedAt: Date
}

describe('HealthCycleService vNext', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  it.each(['owner', 'member'] as const)('allows %s to save a full daily log with vNext enum fields', async role => {
    const prisma = {
      healthCycleDailyLog: {
        upsert: jest.fn().mockResolvedValue(createDailyLog({
          flowLevel: HealthCycleFlowLevel.medium,
          flowColor: HealthCycleFlowColor.bright_red,
          painLevel: HealthCyclePainLevel.moderate,
          note: 'today'
        }))
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService(role))

    const result = await service.upsertDailyLog('user-1', '2026-07-09', {
      flowLevel: HealthCycleFlowLevel.medium,
      flowColor: HealthCycleFlowColor.bright_red,
      painLevel: HealthCyclePainLevel.moderate,
      note: 'today'
    })

    expect(result).toEqual(expect.objectContaining({
      logDate: '2026-07-09',
      flowLevel: HealthCycleFlowLevel.medium,
      flowColor: HealthCycleFlowColor.bright_red,
      painLevel: HealthCyclePainLevel.moderate,
      note: 'today'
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
        flowColor: HealthCycleFlowColor.bright_red,
        painLevel: HealthCyclePainLevel.moderate,
        lastUpdatedByUserId: 'user-1'
      }),
      update: expect.objectContaining({
        flowColor: HealthCycleFlowColor.bright_red,
        painLevel: HealthCyclePainLevel.moderate,
        lastUpdatedByUserId: 'user-1'
      })
    }))
  })

  it('returns vNext daily-log options', () => {
    const service = new HealthCycleService({} as PrismaService, createSessionService('member'))

    expect(service.getDailyLogOptions()).toEqual(expect.objectContaining({
      flowLevels: [
        HealthCycleFlowLevel.very_light,
        HealthCycleFlowLevel.light,
        HealthCycleFlowLevel.medium,
        HealthCycleFlowLevel.heavy,
        HealthCycleFlowLevel.very_heavy
      ],
      flowColors: [
        HealthCycleFlowColor.light_red,
        HealthCycleFlowColor.bright_red,
        HealthCycleFlowColor.dark_red,
        HealthCycleFlowColor.brown,
        HealthCycleFlowColor.black
      ],
      painLevels: [
        HealthCyclePainLevel.none,
        HealthCyclePainLevel.mild,
        HealthCyclePainLevel.moderate,
        HealthCyclePainLevel.severe,
        HealthCyclePainLevel.extreme
      ]
    }))
  })

  it('returns calendar days with backend-owned actions and log state', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            id: 'period-1',
            startDate: new Date('2026-07-01T00:00:00.000Z'),
            endDate: new Date('2026-07-05T00:00:00.000Z')
          })
        ])
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([
          createDailyLog({
            logDate: new Date('2026-07-09T00:00:00.000Z')
          })
        ])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getCalendar('user-1', {
      startDate: '2026-07-01',
      endDate: '2026-07-14',
      selectedDate: '2026-07-09'
    })

    expect(result.today).toBe('2026-07-09')
    expect(result.days.find(day => day.date === '2026-07-02')).toEqual(expect.objectContaining({
      phase: 'period',
      primaryAction: expect.objectContaining({ type: 'none' })
    }))
    expect(result.days.find(day => day.date === '2026-07-06')?.primaryAction).toEqual(expect.objectContaining({
      type: 'update_previous_period_end',
      label: '月经结束',
      targetPeriodId: 'period-1'
    }))
    expect(result.days.find(day => day.date === '2026-07-11')?.primaryAction).toEqual(expect.objectContaining({
      type: 'create_period_start',
      label: '月经来了'
    }))
    expect(result.days.find(day => day.date === '2026-07-09')).toEqual(expect.objectContaining({
      cyclePhase: expect.objectContaining({
        key: 'follicular',
        label: '卵泡期',
        cycleDay: 9
      }),
      hasDailyLog: true,
      dailyLog: expect.objectContaining({ logDate: '2026-07-09' })
    }))
    expect(result.days.find(day => day.date === '2026-07-12')).toEqual(expect.objectContaining({
      cyclePhase: expect.objectContaining({
        key: 'fertile_window',
        label: '易孕期',
        cycleDay: 12
      })
    }))
  })

  it('updates a previous period end through the period-events end action', async () => {
    const updatedPeriod = createPeriod({
      id: 'period-1',
      endDate: new Date('2026-07-06T00:00:00.000Z'),
      periodDays: 6
    })
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn()
          .mockResolvedValueOnce([createPeriod()])
          .mockResolvedValueOnce([updatedPeriod])
          .mockResolvedValueOnce([updatedPeriod]),
        findFirst: jest.fn().mockResolvedValue(createPeriod()),
        update: jest.fn().mockResolvedValue(updatedPeriod)
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    const result = await service.endPeriodEvent('user-1', {
      date: '2026-07-06',
      targetPeriodId: 'period-1'
    })

    expect(result.action).toEqual(expect.objectContaining({
      type: 'update_previous_period_end',
      targetPeriodId: 'period-1'
    }))
    expect(result.period).toEqual(expect.objectContaining({
      id: 'period-1',
      endDate: '2026-07-06',
      periodDays: 6
    }))
    expect(prisma.healthCyclePeriod.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'period-1' },
      data: expect.objectContaining({
        endDate: new Date('2026-07-06T00:00:00.000Z'),
        periodDays: 6,
        lastUpdatedByUserId: 'user-1'
      })
    }))
  })

  it('offers a backfill start for a missed cycle instead of editing the previous period end', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-25T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            id: 'september',
            startDate: new Date('2026-09-21T00:00:00.000Z'),
            endDate: new Date('2026-09-27T00:00:00.000Z'),
            cycleDays: 27,
            periodDays: 7
          }),
          createPeriod({
            id: 'august',
            startDate: new Date('2026-08-25T00:00:00.000Z'),
            endDate: new Date('2026-08-31T00:00:00.000Z'),
            cycleDays: 27,
            periodDays: 7
          })
        ])
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getCalendar('user-1', {
      startDate: '2026-09-01',
      endDate: '2026-10-31',
      selectedDate: '2026-10-18'
    })

    // Well past the 5-day edit window and far from the previous period: this is a new cycle.
    expect(result.days.find(day => day.date === '2026-10-18')?.primaryAction).toEqual(
      expect.objectContaining({ type: 'insert_period_start', label: '补录经期开始' })
    )
    // A date inside the edit window still closes the previous period.
    expect(result.days.find(day => day.date === '2026-09-29')?.primaryAction).toEqual(
      expect.objectContaining({ type: 'update_previous_period_end', targetPeriodId: 'september' })
    )
  })

  it('auto-fills the predicted cycle as a real record once its start date arrives', async () => {
    // Forecast start 2026-07-31 (30d cycle from 2026-07-01); window 2026-07-31..08-04.
    jest.useFakeTimers().setSystemTime(new Date('2026-08-10T02:30:00.000Z'))
    const create = jest.fn().mockResolvedValue(createPeriod({ id: 'autofill-1' }))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([createPeriod()]),
        create,
        update: jest.fn(),
        delete: jest.fn()
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    await service.getCalendar('user-1', {
      startDate: '2026-07-01',
      endDate: '2026-08-10',
      selectedDate: '2026-08-10'
    })

    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        startDate: new Date('2026-07-31T00:00:00.000Z'),
        // Window already passed: written closed so it cannot block the next cycle.
        endDate: new Date('2026-08-04T00:00:00.000Z'),
        source: HealthCyclePeriodSource.manual,
        lastUpdatedByUserId: 'user-1'
      })
    }))
    // No placeholder source survives.
    expect(create).not.toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ source: HealthCyclePeriodSource.predicted })
    }))
  })

  it('does not auto-fill while the start date is still ahead', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const create = jest.fn()
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([createPeriod()]),
        create,
        update: jest.fn(),
        delete: jest.fn()
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    await service.getCalendar('user-1', {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      selectedDate: '2026-07-09'
    })

    expect(create).not.toHaveBeenCalled()
  })

  it('skips auto-fill entirely when the household disabled it', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-10T02:30:00.000Z'))
    const create = jest.fn()
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ autoFillEnabled: false }))
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([createPeriod()]),
        create,
        update: jest.fn(),
        delete: jest.fn()
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    await service.getCalendar('user-1', {
      startDate: '2026-07-01',
      endDate: '2026-08-10',
      selectedDate: '2026-08-10'
    })

    expect(create).not.toHaveBeenCalled()
  })

  it('rejects mismatched period-event targets', async () => {
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([createPeriod()])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('member'))

    await expect(service.endPeriodEvent('user-1', {
      date: '2026-07-06',
      targetPeriodId: 'period-other'
    })).rejects.toBeInstanceOf(BadRequestException)
  })

  it.each([
    [0, HealthCyclePainLevel.none],
    [1, HealthCyclePainLevel.mild],
    [3, HealthCyclePainLevel.mild],
    [4, HealthCyclePainLevel.moderate],
    [6, HealthCyclePainLevel.moderate],
    [7, HealthCyclePainLevel.severe],
    [8, HealthCyclePainLevel.severe],
    [9, HealthCyclePainLevel.extreme],
    [10, HealthCyclePainLevel.extreme],
    [null, null]
  ] as const)('maps legacy pain level %s to %s', (legacy, expected) => {
    expect(mapLegacyPainLevelToVNext(legacy)).toBe(expected)
  })

  it('uses settings or system defaults when migration backfills missing period end dates', () => {
    const migrationSql = readFileSync(
      'prisma/migrations/20260709120000_health_cycle_calendar_vnext/migration.sql',
      'utf8'
    )

    expect(migrationSql).toContain('COALESCE(s.average_period_days, 5) AS inferred_period_days')
    expect(migrationSql).toContain('COALESCE(s.average_cycle_days, 28) AS fallback_cycle_days')
    expect(migrationSql).not.toContain('COALESCE(s.average_period_days, p.period_days, 5)')
    expect(migrationSql).not.toContain('COALESCE(s.average_cycle_days, p.cycle_days, 28)')
  })

  it('reports households missing health-cycle settings in the migration verification SQL', () => {
    const verificationSql = readFileSync('prisma/health-cycle-vnext-verification.sql', 'utf8')

    expect(verificationSql).toContain('period_households_without_settings')
    expect(verificationSql).toContain('LEFT JOIN health_cycle_settings')
  })

  it('returns a household-scoped daily briefing for Open Platform reads without creating settings', async () => {
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn()
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            startDate: new Date('2026-07-01T00:00:00.000Z'),
            endDate: new Date('2026-07-05T00:00:00.000Z')
          })
        ])
      },
      healthCycleDailyLog: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getDailyBriefingForHousehold('household-open', '2026-07-10')

    expect(result).toEqual(expect.objectContaining({
      date: '2026-07-10',
      recording: expect.objectContaining({
        todayRecorded: false
      }),
      summary: expect.objectContaining({
        mode: HealthCycleMode.period,
        cycleDay: 10,
        phase: 'follicular',
        phaseLabel: '卵泡期',
        cyclePhase: expect.objectContaining({
          key: 'follicular',
          label: '卵泡期',
          cycleDay: 10
        })
      })
    }))
    expect(prisma.healthCycleSettings.create).not.toHaveBeenCalled()
    expect(prisma.healthCycleDailyLog.findUnique).toHaveBeenCalledWith({
      where: {
        householdId_logDate: {
          householdId: 'household-open',
          logDate: new Date('2026-07-10T00:00:00.000Z')
        }
      }
    })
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

function createSettings (overrides: Partial<SettingsRecord> = {}): SettingsRecord {
  return {
    ...createSettingsRecord(),
    ...overrides
  }
}

function createSettingsRecord (): SettingsRecord {
  return {
    id: 'settings-1',
    householdId: 'household-1',
    mode: HealthCycleMode.period,
    timezone: 'Asia/Shanghai',
    averageCycleDays: 28,
    averagePeriodDays: 5,
    smartPredictionEnabled: true,
    autoFillEnabled: true,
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

function createPeriod (overrides: Partial<PeriodRecord> = {}): PeriodRecord {
  return {
    ...createPeriodRecord(),
    ...overrides
  }
}

function createPeriodRecord (): PeriodRecord {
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

function createDailyLog (overrides: Partial<DailyLogRecord> = {}): DailyLogRecord {
  return {
    ...createDailyLogRecord(),
    ...overrides
  }
}

function createDailyLogRecord (): DailyLogRecord {
  return {
    id: 'log-1',
    householdId: 'household-1',
    logDate: new Date('2026-07-09T00:00:00.000Z'),
    flowLevel: HealthCycleFlowLevel.light,
    flowColor: HealthCycleFlowColor.bright_red,
    painLevel: HealthCyclePainLevel.mild,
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
