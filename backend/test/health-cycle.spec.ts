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
import { ReminderSchedulerService } from '../src/reminders/reminder-scheduler.service'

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

  it('returns calendar days with backend-owned Meiyou actions, fertile window [-5, +4], summary and log state', async () => {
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
      endDate: '2026-07-25',
      selectedDate: '2026-07-09'
    })

    expect(result.today).toBe('2026-07-09')
    expect(result.summary).toEqual(expect.objectContaining({
      statusKey: 'follicular',
      nextPeriodStart: '2026-07-31',
      daysUntilNextPeriod: 22,
      delayedDays: null
    }))
    // 经期第一天允许取消本次经期
    expect(result.days.find(day => day.date === '2026-07-01')).toEqual(expect.objectContaining({
      phase: 'period',
      primaryAction: expect.objectContaining({
        type: 'delete_period',
        label: '取消本次经期',
        targetPeriodId: 'period-1',
        confirmMessage: expect.stringContaining('7月1日')
      })
    }))
    // 经期中间日允许提前结束
    expect(result.days.find(day => day.date === '2026-07-02')).toEqual(expect.objectContaining({
      phase: 'period',
      primaryAction: expect.objectContaining({
        type: 'update_period_end',
        label: '大姨妈走了',
        targetPeriodId: 'period-1',
        confirmMessage: expect.stringContaining('7月2日')
      })
    }))
    // 经期最后一天仅提示，不提供重复结束
    expect(result.days.find(day => day.date === '2026-07-05')?.primaryAction).toEqual(expect.objectContaining({
      type: 'none',
      label: '已是经期最后一天'
    }))
    // 经期结束后 5 天内（且不晚于今天）允许延长经期结束日
    expect(result.days.find(day => day.date === '2026-07-06')?.primaryAction).toEqual(expect.objectContaining({
      type: 'update_previous_period_end',
      label: '大姨妈走了',
      targetPeriodId: 'period-1',
      confirmMessage: expect.stringContaining('7月6日')
    }))
    // 未来日期禁止记录经期
    expect(result.days.find(day => day.date === '2026-07-11')?.primaryAction).toEqual(expect.objectContaining({
      type: 'none',
      label: '未到该日期',
      disabledReason: '不能记录未来的经期哦'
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
    // 周期 30 天 -> 排卵日 7月17日 -> 美柚排卵期窗口 [-5, +4] 为 7月12日 ~ 7月21日
    expect(result.days.find(day => day.date === '2026-07-12')).toEqual(expect.objectContaining({
      phase: 'fertile_window',
      cyclePhase: expect.objectContaining({
        key: 'fertile_window',
        label: '易孕期',
        cycleDay: 12
      })
    }))
    expect(result.days.find(day => day.date === '2026-07-17')).toEqual(expect.objectContaining({
      phase: 'ovulation',
      cyclePhase: expect.objectContaining({ key: 'ovulation', label: '排卵日', cycleDay: 17 })
    }))
    expect(result.days.find(day => day.date === '2026-07-21')).toEqual(expect.objectContaining({
      phase: 'fertile_window',
      cyclePhase: expect.objectContaining({ key: 'fertile_window', cycleDay: 21 })
    }))
    expect(result.days.find(day => day.date === '2026-07-22')?.phase).toBe('ordinary_reference')
  })

  it('updates a previous period end through the period-events end action', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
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

  it('shortens an existing period when marking end on an inner day', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const shortened = createPeriod({
      id: 'period-1',
      startDate: new Date('2026-07-01T00:00:00.000Z'),
      endDate: new Date('2026-07-03T00:00:00.000Z'),
      periodDays: 3
    })
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn()
          .mockResolvedValueOnce([createPeriod()])
          .mockResolvedValueOnce([shortened])
          .mockResolvedValueOnce([shortened]),
        findFirst: jest.fn().mockResolvedValue(createPeriod()),
        update: jest.fn().mockResolvedValue(shortened)
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.endPeriodEvent('user-1', {
      date: '2026-07-03',
      targetPeriodId: 'period-1'
    })

    expect(result.action.type).toBe('update_period_end')
    expect(result.period.endDate).toBe('2026-07-03')
    expect(result.period.periodDays).toBe(3)
  })

  it('creates a closed period automatically and rejects future period starts', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-10T02:30:00.000Z'))
    const created = createPeriod({
      id: 'period-new',
      startDate: new Date('2026-07-10T00:00:00.000Z'),
      endDate: new Date('2026-07-14T00:00:00.000Z'),
      cycleDays: 28,
      periodDays: 5
    })
    const create = jest.fn().mockResolvedValue(created)
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([created])
          .mockResolvedValueOnce([created])
          .mockResolvedValueOnce([created]),
        create,
        update: jest.fn()
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.startPeriodEvent('user-1', { date: '2026-07-10' })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        startDate: new Date('2026-07-10T00:00:00.000Z'),
        endDate: new Date('2026-07-14T00:00:00.000Z'),
        periodDays: 5
      })
    }))
    expect(result.period.endDate).toBe('2026-07-14')

    await expect(service.startPeriodEvent('user-1', { date: '2026-07-18' }))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('deletes a period event and recomputes adjacent cycle caches', async () => {
    const remaining = createPeriod({
      id: 'period-1',
      startDate: new Date('2026-07-01T00:00:00.000Z'),
      endDate: new Date('2026-07-05T00:00:00.000Z'),
      cycleDays: 30,
      periodDays: 5
    })
    const deleteMock = jest.fn().mockResolvedValue({ id: 'period-2' })
    const updateMock = jest.fn().mockResolvedValue({ ...remaining, cycleDays: 28 })
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findFirst: jest.fn().mockResolvedValue(createPeriod({ id: 'period-2' })),
        delete: deleteMock,
        findMany: jest.fn()
          .mockResolvedValueOnce([remaining])
          .mockResolvedValueOnce([{ ...remaining, cycleDays: 28 }]),
        update: updateMock
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.deletePeriodEvent('user-1', 'period-2')
    expect(result).toEqual({ id: 'period-2', deleted: true })
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: 'period-2' } })
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'period-1' },
      data: expect.objectContaining({ cycleDays: 28 })
    }))
  })

  it('distinguishes historical backfill from advancing next period start and enforces 5-day gap', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-25T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ averagePeriodDays: 5, averageCycleDays: 28 }))
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            id: 'october',
            startDate: new Date('2026-10-10T00:00:00.000Z'),
            endDate: new Date('2026-10-14T00:00:00.000Z'),
            cycleDays: 28,
            periodDays: 5
          }),
          createPeriod({
            id: 'september',
            startDate: new Date('2026-09-26T00:00:00.000Z'),
            endDate: new Date('2026-09-30T00:00:00.000Z'),
            cycleDays: 14,
            periodDays: 5
          })
        ])
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getCalendar('user-1', {
      startDate: '2026-08-20',
      endDate: '2026-10-25',
      selectedDate: '2026-10-18'
    })

    // 远早于 9月26日 (> Y+4 = 9 天)：独立补录历史经期，绝不把 9月26日 拉长
    expect(result.days.find(day => day.date === '2026-09-01')?.primaryAction).toEqual(
      expect.objectContaining({ type: 'insert_period_start', label: '大姨妈来了', targetPeriodId: null })
    )
    // 距离 9月26日 仅 3 天 (<= 9 天)：提前下次经期开始日并带确认提示
    expect(result.days.find(day => day.date === '2026-09-23')?.primaryAction).toEqual(
      expect.objectContaining({
        type: 'update_next_period_start',
        label: '大姨妈来了',
        targetPeriodId: 'september',
        confirmMessage: expect.stringContaining('9月26日')
      })
    )
    // 9月30日 与 10月10日 之间只隔 9 天，10月5日 会导致距 10月10日 不足 5 天 -> 拦截提示
    expect(result.days.find(day => day.date === '2026-10-05')?.primaryAction).toEqual(
      expect.objectContaining({ type: 'none', disabledReason: expect.stringContaining('过近') })
    )
    // 10月22日 距 10月14日 超过 5 天且无后续经期 -> 新建下一轮经期
    expect(result.days.find(day => day.date === '2026-10-22')?.primaryAction).toEqual(
      expect.objectContaining({ type: 'create_period_start', label: '大姨妈来了' })
    )
  })

  it('never silently auto-fills predicted periods on GET /calendar and reports delayed state when overdue', async () => {
    // Forecast start 2026-07-31 (30d cycle from 2026-07-01); today is 2026-08-05 (delayed 5 days).
    jest.useFakeTimers().setSystemTime(new Date('2026-08-05T02:30:00.000Z'))
    const create = jest.fn()
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ autoFillEnabled: true }))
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

    const result = await service.getCalendar('user-1', {
      startDate: '2026-07-25',
      endDate: '2026-09-25',
      selectedDate: '2026-08-05'
    })

    expect(create).not.toHaveBeenCalled()
    expect(result.summary).toEqual(expect.objectContaining({
      statusKey: 'delayed',
      delayedDays: 5,
      headline: '预计经期已推迟 5 天'
    }))
    expect(result.days.find(day => day.date === '2026-08-05')?.cyclePhase).toEqual(expect.objectContaining({
      key: 'delayed',
      label: '推迟观察'
    }))
    // 未来第 2 个预测周期（2026-08-30 ~ 2026-09-03）依然连续投射，不会误标为推迟
    expect(result.days.find(day => day.date === '2026-08-30')).toEqual(expect.objectContaining({
      phase: 'predicted_period',
      cyclePhase: expect.objectContaining({ key: 'predicted_period', cycleDay: 1 })
    }))
    expect(result.days.find(day => day.date === '2026-09-15')).toEqual(expect.objectContaining({
      phase: 'ovulation',
      cyclePhase: expect.objectContaining({ key: 'ovulation' })
    }))
  })

  it('computes historical cycle phases independently and leaves dates before first record empty', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-10T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ averageCycleDays: 28, averagePeriodDays: 5 }))
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            id: 'aug',
            startDate: new Date('2026-08-01T00:00:00.000Z'),
            endDate: new Date('2026-08-05T00:00:00.000Z'),
            cycleDays: 31,
            periodDays: 5
          }),
          createPeriod({
            id: 'jul',
            startDate: new Date('2026-07-01T00:00:00.000Z'),
            endDate: new Date('2026-07-05T00:00:00.000Z'),
            cycleDays: 31,
            periodDays: 5
          })
        ])
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const result = await service.getCalendar('user-1', {
      startDate: '2026-06-25',
      endDate: '2026-08-15',
      selectedDate: '2026-08-10'
    })

    // 首次记录（7月1日）之前不再伪造卵泡期第 1 天
    expect(result.days.find(day => day.date === '2026-06-28')).toEqual(expect.objectContaining({
      phase: 'ordinary_reference',
      cyclePhase: null
    }))
    // 历史周期 7月1日 -> 8月1日（实际 31 天）：排卵日反推为 8月1日 - 14 = 7月18日
    expect(result.days.find(day => day.date === '2026-07-18')).toEqual(expect.objectContaining({
      phase: 'ovulation',
      cyclePhase: expect.objectContaining({ key: 'ovulation', cycleDay: 18 })
    }))
  })

  it('includes recentPeriods in trends response', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-10T02:30:00.000Z'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings())
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({ id: 'p-2', startDate: new Date('2026-08-01T00:00:00.000Z'), endDate: new Date('2026-08-05T00:00:00.000Z') }),
          createPeriod({ id: 'p-1', startDate: new Date('2026-07-01T00:00:00.000Z'), endDate: new Date('2026-07-05T00:00:00.000Z') })
        ])
      },
      healthCycleDailyLog: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(prisma, createSessionService('owner'))

    const trends = await service.getTrends('user-1')
    expect(trends.recentPeriods).toHaveLength(2)
    expect(trends.recentPeriods[0]).toEqual(expect.objectContaining({
      id: 'p-2',
      startDate: '2026-08-01',
      endDate: '2026-08-05'
    }))
  })

  it('rejects mismatched period-event targets', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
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

  it('cancels queued health-cycle reminders when recording an early period start and tolerates queue errors', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-14T02:30:00.000Z'))
    const previous = createPeriod({
      id: 'period-prev',
      startDate: new Date('2026-11-18T00:00:00.000Z'),
      endDate: new Date('2026-11-22T00:00:00.000Z'),
      cycleDays: 28,
      periodDays: 5
    })
    const created = createPeriod({
      id: 'period-early',
      startDate: new Date('2026-12-14T00:00:00.000Z'),
      endDate: new Date('2026-12-18T00:00:00.000Z'),
      cycleDays: 28,
      periodDays: 5
    })
    const cancelHealthCycleReminders = jest.fn().mockRejectedValueOnce(new Error('redis down'))
    const prisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ averageCycleDays: 28, averagePeriodDays: 5 }))
      },
      healthCyclePeriod: {
        findMany: jest.fn()
          .mockResolvedValueOnce([previous])
          .mockResolvedValueOnce([created, previous])
          .mockResolvedValueOnce([created, previous]),
        create: jest.fn().mockResolvedValue(created),
        update: jest.fn().mockResolvedValue({ ...previous, cycleDays: 26 })
      }
    } as unknown as PrismaService
    const service = new HealthCycleService(
      prisma,
      createSessionService('owner'),
      { cancelHealthCycleReminders } as unknown as ReminderSchedulerService
    )

    const result = await service.startPeriodEvent('user-1', { date: '2026-12-14' })

    expect(result.period.startDate).toBe('2026-12-14')
    expect(cancelHealthCycleReminders).toHaveBeenCalledWith('household-1')
  })

  it('returns null from getForecastForHousehold without observed periods and shifts forecast after early start', async () => {
    const emptyPrisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(null)
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([])
      }
    } as unknown as PrismaService
    const emptyService = new HealthCycleService(emptyPrisma, createSessionService('owner'))
    expect(await emptyService.getForecastForHousehold('household-empty')).toBeNull()

    const shiftedPrisma = {
      healthCycleSettings: {
        findUnique: jest.fn().mockResolvedValue(createSettings({ averageCycleDays: 28, smartPredictionEnabled: false }))
      },
      healthCyclePeriod: {
        findMany: jest.fn().mockResolvedValue([
          createPeriod({
            id: 'period-early',
            startDate: new Date('2026-12-14T00:00:00.000Z'),
            endDate: new Date('2026-12-18T00:00:00.000Z'),
            cycleDays: 28,
            periodDays: 5
          }),
          createPeriod({
            id: 'period-prev',
            startDate: new Date('2026-11-18T00:00:00.000Z'),
            endDate: new Date('2026-11-22T00:00:00.000Z'),
            cycleDays: 26,
            periodDays: 5
          })
        ])
      }
    } as unknown as PrismaService
    const shiftedService = new HealthCycleService(shiftedPrisma, createSessionService('owner'))
    const forecast = await shiftedService.getForecastForHousehold('household-1')
    expect(forecast?.nextPeriodStart).toBe('2027-01-11')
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
