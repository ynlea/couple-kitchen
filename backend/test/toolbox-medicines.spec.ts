import { BadRequestException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ToolboxMedicinesService } from '../src/toolbox/toolbox-medicines.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('ToolboxMedicinesService', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  it('returns a household-scoped server-calculated medicine view', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const prisma = {
      medicine: {
        findMany: jest.fn().mockResolvedValue([
          createMedicine({
            imageUrl: 'https://assets.example/medicine.jpg',
            imageObjectKey: 'households/household-1/medicine-images/medicine.jpg',
            baselineRemainingQuantity: 20,
            baselineDate: new Date('2026-07-01T00:00:00.000Z'),
            dailyConsumptionQuantity: 1,
            unitsPerBox: 24
          })
        ])
      }
    } as unknown as PrismaService
    const service = new ToolboxMedicinesService(prisma, createSessionService(), createUploadsService())

    const result = await service.getCalculator('user-1', 30)

    expect(result.calculationContext).toEqual({
      targetDays: 30,
      lowStockDays: 7,
      timezone: 'Asia/Shanghai',
      businessDate: '2026-07-09',
      calculatedAt: '2026-07-09T02:30:00.000Z'
    })
    expect(result.summary).toEqual({
      total: 1,
      lowStock: 0,
      purchaseNeeded: 1,
      totalBoxes: 1
    })
    expect(result.list[0]).toEqual(expect.objectContaining({
      id: 'medicine-1',
      name: 'Vitamin C',
      imageUrl: 'https://assets.example/medicine.jpg',
      imageObjectKey: 'households/household-1/medicine-images/medicine.jpg',
      calculation: {
        estimatedRemainingQuantity: 12,
        estimatedDaysRemaining: 12,
        unitsNeededForTarget: 18,
        boxesToBuy: 1,
        isLowStock: false
      }
    }))
    expect(prisma.medicine.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        householdId: 'household-1',
        archivedAt: null
      }
    }))
  })

  it('rounds decimal quantities and marks low stock at seven days or below', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const prisma = {
      medicine: {
        findMany: jest.fn().mockResolvedValue([
          createMedicine({
            baselineRemainingQuantity: 4,
            baselineDate: new Date('2026-07-08T00:00:00.000Z'),
            dailyConsumptionQuantity: 0.5,
            unitsPerBox: 10
          })
        ])
      }
    } as unknown as PrismaService
    const service = new ToolboxMedicinesService(prisma, createSessionService(), createUploadsService())

    const result = await service.getCalculator('user-1', 30)

    expect(result.summary.lowStock).toBe(1)
    expect(result.list[0].calculation).toEqual({
      estimatedRemainingQuantity: 3.5,
      estimatedDaysRemaining: 7,
      unitsNeededForTarget: 11.5,
      boxesToBuy: 2,
      isLowStock: true
    })
  })

  it('rejects invalid target days before querying medicines', async () => {
    const prisma = {
      medicine: {
        findMany: jest.fn()
      }
    } as unknown as PrismaService
    const service = new ToolboxMedicinesService(prisma, createSessionService(), createUploadsService())

    await expect(service.getCalculator('user-1', 0)).rejects.toBeInstanceOf(BadRequestException)
    expect(prisma.medicine.findMany).not.toHaveBeenCalled()
  })

  it('uses the shared estimated remaining calculation for quick stock adjustment', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-09T02:30:00.000Z'))
    const updatedMedicine = createMedicine({
      baselineRemainingQuantity: 36,
      baselineDate: new Date('2026-07-09T00:00:00.000Z')
    })
    const prisma = {
      medicine: {
        findFirst: jest.fn().mockResolvedValue(createMedicine({
          baselineRemainingQuantity: 20,
          baselineDate: new Date('2026-07-01T00:00:00.000Z'),
          dailyConsumptionQuantity: 1,
          unitsPerBox: 24
        })),
        update: jest.fn().mockResolvedValue(updatedMedicine)
      }
    } as unknown as PrismaService
    const service = new ToolboxMedicinesService(prisma, createSessionService(), createUploadsService())

    await service.adjustStock('user-1', 'medicine-1', {
      addedBoxes: 1
    })

    expect(prisma.medicine.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        lastUpdatedByUserId: 'user-1',
        baselineDate: new Date('2026-07-09T00:00:00.000Z')
      })
    }))
    const updateCall = (prisma.medicine.update as jest.Mock).mock.calls[0][0]
    expect(Number(updateCall.data.baselineRemainingQuantity)).toBe(36)
  })

  it('creates medicines without requiring image fields', async () => {
    const createdMedicine = createMedicine()
    const prisma = {
      medicine: {
        create: jest.fn().mockResolvedValue(createdMedicine)
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const service = new ToolboxMedicinesService(prisma, createSessionService(), uploadsService)

    const result = await service.createMedicine('user-1', {
      name: 'Vitamin C',
      baselineRemainingQuantity: 20,
      dailyConsumptionQuantity: 1,
      unitsPerBox: 24
    })

    expect(prisma.medicine.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        imageUrl: null,
        imageObjectKey: null
      })
    }))
    expect(uploadsService.findScopedObject).not.toHaveBeenCalled()
    expect(result.imageUrl).toBeNull()
    expect(result.imageObjectKey).toBeNull()
  })

  it('stores medicine images from scoped object keys and derives the public URL server-side', async () => {
    const objectKey = 'households/household-1/medicine-images/medicine.jpg'
    const createdMedicine = createMedicine({
      imageUrl: `https://assets.example/${objectKey}`,
      imageObjectKey: objectKey
    })
    const prisma = {
      medicine: {
        create: jest.fn().mockResolvedValue(createdMedicine)
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const service = new ToolboxMedicinesService(prisma, createSessionService(), uploadsService)

    const result = await service.createMedicine('user-1', {
      name: 'Vitamin C',
      baselineRemainingQuantity: 20,
      dailyConsumptionQuantity: 1,
      unitsPerBox: 24,
      imageUrl: 'https://client.example/stale.jpg',
      imageObjectKey: ` ${objectKey} `
    })

    expect(uploadsService.findScopedObject).toHaveBeenCalledWith('household-1', objectKey)
    expect(prisma.medicine.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        imageUrl: `https://assets.example/${objectKey}`,
        imageObjectKey: objectKey
      })
    }))
    expect(result).toEqual(expect.objectContaining({
      imageUrl: `https://assets.example/${objectKey}`,
      imageObjectKey: objectKey
    }))
  })

  it('clears medicine image fields when update receives blank values', async () => {
    const prisma = {
      medicine: {
        findFirst: jest.fn().mockResolvedValue(createMedicine({
          imageUrl: 'https://assets.example/old.jpg',
          imageObjectKey: 'households/household-1/medicine-images/old.jpg'
        })),
        update: jest.fn().mockResolvedValue(createMedicine({
          imageUrl: null,
          imageObjectKey: null
        }))
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const service = new ToolboxMedicinesService(prisma, createSessionService(), uploadsService)

    const result = await service.updateMedicine('user-1', 'medicine-1', {
      imageUrl: ' ',
      imageObjectKey: null
    })

    expect(prisma.medicine.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        imageUrl: null,
        imageObjectKey: null
      })
    }))
    expect(uploadsService.findScopedObject).not.toHaveBeenCalled()
    expect(result.imageUrl).toBeNull()
    expect(result.imageObjectKey).toBeNull()
  })

  it('preserves medicine image fields when update omits image inputs', async () => {
    const prisma = {
      medicine: {
        findFirst: jest.fn().mockResolvedValue(createMedicine({
          imageUrl: 'https://assets.example/old.jpg',
          imageObjectKey: 'households/household-1/medicine-images/old.jpg'
        })),
        update: jest.fn().mockResolvedValue(createMedicine({
          name: 'Vitamin D',
          imageUrl: 'https://assets.example/old.jpg',
          imageObjectKey: 'households/household-1/medicine-images/old.jpg'
        }))
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService()
    const service = new ToolboxMedicinesService(prisma, createSessionService(), uploadsService)

    await service.updateMedicine('user-1', 'medicine-1', {
      name: 'Vitamin D'
    })

    const updateCall = (prisma.medicine.update as jest.Mock).mock.calls[0][0]
    expect(updateCall.data).not.toHaveProperty('imageUrl')
    expect(updateCall.data).not.toHaveProperty('imageObjectKey')
    expect(uploadsService.findScopedObject).not.toHaveBeenCalled()
  })

  it('rejects medicine image object keys outside the current household scope', async () => {
    const objectKey = 'households/other/medicine-images/medicine.jpg'
    const prisma = {
      medicine: {
        create: jest.fn()
      }
    } as unknown as PrismaService
    const uploadsService = createUploadsService({
      findScopedObject: jest.fn().mockResolvedValue(null)
    })
    const service = new ToolboxMedicinesService(prisma, createSessionService(), uploadsService)

    await expect(service.createMedicine('user-1', {
      name: 'Vitamin C',
      baselineRemainingQuantity: 20,
      dailyConsumptionQuantity: 1,
      unitsPerBox: 24,
      imageObjectKey: objectKey
    })).rejects.toBeInstanceOf(BadRequestException)

    expect(uploadsService.findScopedObject).toHaveBeenCalledWith('household-1', objectKey)
    expect(prisma.medicine.create).not.toHaveBeenCalled()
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

function createUploadsService (overrides: Partial<UploadsService> = {}) {
  const objectKey = 'households/household-1/medicine-images/medicine.jpg'

  return {
    findScopedObject: jest.fn().mockResolvedValue({
      objectKey
    }),
    getPublicUrl: jest.fn((key: string) => `https://assets.example/${key}`),
    ...overrides
  } as unknown as UploadsService
}

type MedicineFixtureBase = ReturnType<typeof createMedicineRecord>
type MedicineQuantityKeys = 'baselineRemainingQuantity' | 'dailyConsumptionQuantity' | 'unitsPerBox'
type MedicineImageKeys = 'imageUrl' | 'imageObjectKey'
type MedicineFixtureOverrides = Partial<Omit<MedicineFixtureBase, MedicineQuantityKeys | MedicineImageKeys>> & {
  baselineRemainingQuantity?: number
  dailyConsumptionQuantity?: number
  unitsPerBox?: number
  imageUrl?: string | null
  imageObjectKey?: string | null
}

function createMedicine (overrides: MedicineFixtureOverrides = {}) {
  return {
    ...createMedicineRecord(),
    ...overrides,
    baselineRemainingQuantity: new Prisma.Decimal(overrides.baselineRemainingQuantity ?? 20),
    dailyConsumptionQuantity: new Prisma.Decimal(overrides.dailyConsumptionQuantity ?? 1),
    unitsPerBox: new Prisma.Decimal(overrides.unitsPerBox ?? 24)
  }
}

function createMedicineRecord () {
  return {
    id: 'medicine-1',
    householdId: 'household-1',
    name: 'Vitamin C',
    unitLabel: '\u7247',
    baselineRemainingQuantity: new Prisma.Decimal(20),
    baselineDate: new Date('2026-07-01T00:00:00.000Z'),
    dailyConsumptionQuantity: new Prisma.Decimal(1),
    unitsPerBox: new Prisma.Decimal(24),
    imageUrl: null,
    imageObjectKey: null,
    lastUpdatedByUserId: 'user-1',
    archivedAt: null,
    createdAt: new Date('2026-07-01T09:00:00.000Z'),
    updatedAt: new Date('2026-07-08T09:00:00.000Z'),
    lastUpdatedByUser: {
      id: 'user-1',
      nickname: 'A'
    }
  }
}
