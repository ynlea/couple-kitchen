import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Medicine, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import {
  AdjustMedicineStockDto,
  CreateMedicineDto,
  MedicineCalculationDto,
  MedicineCalculatorResponseDto,
  MedicineResponseDto,
  UpdateMedicineDto
} from './dto/medicine.dto'

const DEFAULT_UNIT_LABEL = '\u7247'
const DEFAULT_TARGET_DAYS = 30
const MAX_TARGET_DAYS = 999
const LOW_STOCK_DAYS = 7
const BUSINESS_TIMEZONE = 'Asia/Shanghai'
const MILLISECONDS_PER_DAY = 86400000

type MedicineRecord = Medicine & {
  lastUpdatedByUser: {
    id: string
    nickname: string | null
  } | null
}

type BusinessDate = {
  value: string
  year: number
  month: number
  day: number
  epochDay: number
}

@Injectable()
export class ToolboxMedicinesService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly uploadsService: UploadsService
  ) {}

  async listMedicines (userId: string): Promise<MedicineResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const medicines = await this.prisma.medicine.findMany({
      where: {
        householdId: membership.householdId,
        archivedAt: null
      },
      orderBy: [
        { updatedAt: 'desc' },
        { createdAt: 'desc' }
      ],
      include: {
        lastUpdatedByUser: {
          select: {
            id: true,
            nickname: true
          }
        }
      }
    })

    return medicines.map(medicine => this.toMedicineResponse(medicine))
  }

  async getCalculator (userId: string, targetDaysInput?: number): Promise<MedicineCalculatorResponseDto> {
    const targetDays = this.normalizeTargetDays(targetDaysInput)
    const membership = await this.getCurrentMembershipOrThrow(userId)
    return this.getCalculatorForHousehold(membership.householdId, targetDays)
  }

  async getCalculatorForHousehold (householdId: string, targetDaysInput?: number): Promise<MedicineCalculatorResponseDto> {
    const targetDays = this.normalizeTargetDays(targetDaysInput)
    const medicines = await this.prisma.medicine.findMany({
      where: {
        householdId,
        archivedAt: null
      },
      orderBy: [
        { updatedAt: 'desc' },
        { createdAt: 'desc' }
      ],
      include: this.responseInclude
    })
    const calculatedAt = new Date()
    const businessDate = this.getBusinessDate(calculatedAt)
    const list = medicines.map(medicine => ({
      ...this.toMedicineResponse(medicine),
      calculation: this.calculateMedicineSnapshot(medicine, targetDays, businessDate)
    }))

    return {
      calculationContext: {
        targetDays,
        lowStockDays: LOW_STOCK_DAYS,
        timezone: BUSINESS_TIMEZONE,
        businessDate: businessDate.value,
        calculatedAt: calculatedAt.toISOString()
      },
      summary: {
        total: list.length,
        lowStock: list.filter(medicine => medicine.calculation.isLowStock).length,
        purchaseNeeded: list.filter(medicine => medicine.calculation.boxesToBuy > 0).length,
        totalBoxes: list.reduce((total, medicine) => total + medicine.calculation.boxesToBuy, 0)
      },
      list
    }
  }

  async createMedicine (userId: string, dto: CreateMedicineDto): Promise<MedicineResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const image = await this.resolveMedicineImage(
      membership.householdId,
      dto.imageUrl,
      dto.imageObjectKey
    )
    const now = this.startOfToday()
    const medicine = await this.prisma.medicine.create({
      data: {
        householdId: membership.householdId,
        name: this.normalizeName(dto.name),
        unitLabel: this.normalizeUnitLabel(dto.unitLabel),
        imageUrl: image.imageUrl,
        imageObjectKey: image.imageObjectKey,
        baselineRemainingQuantity: this.toDecimal(dto.baselineRemainingQuantity),
        baselineDate: now,
        dailyConsumptionQuantity: this.toDecimal(dto.dailyConsumptionQuantity),
        unitsPerBox: this.toDecimal(dto.unitsPerBox),
        lastUpdatedByUserId: userId
      },
      include: this.responseInclude
    })

    return this.toMedicineResponse(medicine)
  }

  async updateMedicine (
    userId: string,
    medicineId: string,
    dto: UpdateMedicineDto
  ): Promise<MedicineResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    await this.getScopedMedicineOrThrow(membership.householdId, medicineId)

    const data: Prisma.MedicineUpdateInput = {
      lastUpdatedByUser: {
        connect: { id: userId }
      }
    }

    if (dto.name !== undefined) {
      data.name = this.normalizeName(dto.name)
    }

    if (dto.unitLabel !== undefined) {
      data.unitLabel = this.normalizeUnitLabel(dto.unitLabel)
    }

    if (dto.baselineRemainingQuantity !== undefined) {
      data.baselineRemainingQuantity = this.toDecimal(dto.baselineRemainingQuantity)
      data.baselineDate = this.startOfToday()
    }

    if (dto.dailyConsumptionQuantity !== undefined) {
      data.dailyConsumptionQuantity = this.toDecimal(dto.dailyConsumptionQuantity)
    }

    if (dto.unitsPerBox !== undefined) {
      data.unitsPerBox = this.toDecimal(dto.unitsPerBox)
    }

    if (dto.imageUrl !== undefined || dto.imageObjectKey !== undefined) {
      const image = await this.resolveMedicineImage(
        membership.householdId,
        dto.imageUrl,
        dto.imageObjectKey
      )
      data.imageUrl = image.imageUrl
      data.imageObjectKey = image.imageObjectKey
    }

    const medicine = await this.prisma.medicine.update({
      where: { id: medicineId },
      data,
      include: this.responseInclude
    })

    return this.toMedicineResponse(medicine)
  }

  async adjustStock (
    userId: string,
    medicineId: string,
    dto: AdjustMedicineStockDto
  ): Promise<MedicineResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const currentMedicine = await this.getScopedMedicineOrThrow(membership.householdId, medicineId)
    const actualRemainingQuantity = dto.actualRemainingQuantity ?? this.getAdjustedRemainingQuantity(currentMedicine, dto)

    const medicine = await this.prisma.medicine.update({
      where: { id: medicineId },
      data: {
        baselineRemainingQuantity: this.toDecimal(actualRemainingQuantity),
        baselineDate: this.startOfToday(),
        lastUpdatedByUserId: userId
      },
      include: this.responseInclude
    })

    return this.toMedicineResponse(medicine)
  }

  async archiveMedicine (userId: string, medicineId: string): Promise<MedicineResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    await this.getScopedMedicineOrThrow(membership.householdId, medicineId)

    const medicine = await this.prisma.medicine.update({
      where: { id: medicineId },
      data: {
        archivedAt: new Date(),
        lastUpdatedByUserId: userId
      },
      include: this.responseInclude
    })

    return this.toMedicineResponse(medicine)
  }

  private readonly responseInclude = {
    lastUpdatedByUser: {
      select: {
        id: true,
        nickname: true
      }
    }
  } satisfies Prisma.MedicineInclude

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private async getScopedMedicineOrThrow (householdId: string, medicineId: string) {
    const medicine = await this.prisma.medicine.findFirst({
      where: {
        id: medicineId,
        householdId,
        archivedAt: null
      }
    })

    if (!medicine) {
      throw new NotFoundException('Medicine was not found in the current household.')
    }

    return medicine
  }

  private async resolveMedicineImage (
    householdId: string,
    imageUrl: string | null | undefined,
    imageObjectKey: string | null | undefined
  ) {
    const normalizedImageObjectKey = this.normalizeOptionalText(imageObjectKey)
    const normalizedImageUrl = this.normalizeOptionalText(imageUrl)

    if (!normalizedImageObjectKey) {
      return {
        imageUrl: normalizedImageUrl,
        imageObjectKey: null
      }
    }

    const uploadedObject = await this.uploadsService.findScopedObject(householdId, normalizedImageObjectKey)

    if (!uploadedObject) {
      throw new BadRequestException('Medicine image object does not belong to this household.')
    }

    return {
      imageUrl: this.uploadsService.getPublicUrl(normalizedImageObjectKey),
      imageObjectKey: normalizedImageObjectKey
    }
  }

  private getAdjustedRemainingQuantity (medicine: Medicine, dto: AdjustMedicineStockDto) {
    const addedBoxes = dto.addedBoxes ?? 0
    const addedUnits = dto.addedUnits ?? 0

    if (addedBoxes === 0 && addedUnits === 0) {
      throw new BadRequestException('Provide actual remaining quantity or added stock.')
    }

    return this.getEstimatedRemainingQuantity(medicine) + (addedBoxes * Number(medicine.unitsPerBox)) + addedUnits
  }

  private getEstimatedRemainingQuantity (medicine: Medicine, businessDate = this.getBusinessDate()) {
    const elapsedDays = this.getElapsedCalendarDays(medicine.baselineDate, businessDate)
    const estimated = Number(medicine.baselineRemainingQuantity) - (elapsedDays * Number(medicine.dailyConsumptionQuantity))
    return Math.max(0, this.roundQuantity(estimated))
  }

  private calculateMedicineSnapshot (
    medicine: Medicine,
    targetDays: number,
    businessDate: BusinessDate
  ): MedicineCalculationDto {
    const estimatedRemainingQuantity = this.getEstimatedRemainingQuantity(medicine, businessDate)
    const dailyConsumptionQuantity = Number(medicine.dailyConsumptionQuantity)
    const unitsPerBox = Number(medicine.unitsPerBox)
    const estimatedDaysRemaining = dailyConsumptionQuantity > 0
      ? this.roundQuantity(estimatedRemainingQuantity / dailyConsumptionQuantity)
      : 0
    const unitsNeededForTarget = this.roundQuantity(Math.max(
      0,
      (targetDays * dailyConsumptionQuantity) - estimatedRemainingQuantity
    ))
    const boxesToBuy = unitsPerBox > 0 ? Math.ceil(unitsNeededForTarget / unitsPerBox) : 0

    return {
      estimatedRemainingQuantity,
      estimatedDaysRemaining,
      unitsNeededForTarget,
      boxesToBuy,
      isLowStock: estimatedDaysRemaining <= LOW_STOCK_DAYS
    }
  }

  private getElapsedCalendarDays (baselineDate: Date, businessDate: BusinessDate) {
    const baselineBusinessDate = this.getBusinessDate(baselineDate)
    return Math.max(0, businessDate.epochDay - baselineBusinessDate.epochDay)
  }

  private startOfToday () {
    return this.toUtcMidnight(this.getBusinessDate())
  }

  private getBusinessDate (date = new Date()): BusinessDate {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
    const parts = formatter.formatToParts(date)
    const year = Number(parts.find(part => part.type === 'year')?.value)
    const month = Number(parts.find(part => part.type === 'month')?.value)
    const day = Number(parts.find(part => part.type === 'day')?.value)

    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      throw new BadRequestException('Failed to resolve medicine calculation business date.')
    }

    return {
      value: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      year,
      month,
      day,
      epochDay: Math.floor(Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY)
    }
  }

  private toUtcMidnight (businessDate: BusinessDate) {
    return new Date(Date.UTC(businessDate.year, businessDate.month - 1, businessDate.day))
  }

  private normalizeTargetDays (targetDays: number | undefined) {
    if (targetDays === undefined) {
      return DEFAULT_TARGET_DAYS
    }

    if (!Number.isInteger(targetDays) || targetDays < 1 || targetDays > MAX_TARGET_DAYS) {
      throw new BadRequestException(`targetDays must be an integer between 1 and ${MAX_TARGET_DAYS}.`)
    }

    return targetDays
  }

  private normalizeName (name: string) {
    const normalizedName = name.trim()

    if (!normalizedName) {
      throw new BadRequestException('Medicine name is required.')
    }

    return normalizedName
  }

  private normalizeUnitLabel (unitLabel: string | undefined) {
    const normalizedUnitLabel = unitLabel?.trim() || DEFAULT_UNIT_LABEL

    if (!normalizedUnitLabel) {
      return DEFAULT_UNIT_LABEL
    }

    return normalizedUnitLabel
  }

  private normalizeOptionalText (value: string | null | undefined) {
    if (value === undefined || value === null) {
      return null
    }

    const normalized = value.trim()
    return normalized || null
  }

  private toDecimal (value: number) {
    return new Prisma.Decimal(this.roundQuantity(value))
  }

  private roundQuantity (value: number) {
    return Math.round(value * 100) / 100
  }

  private toMedicineResponse (medicine: MedicineRecord): MedicineResponseDto {
    return {
      id: medicine.id,
      name: medicine.name,
      unitLabel: medicine.unitLabel,
      imageUrl: medicine.imageUrl,
      imageObjectKey: medicine.imageObjectKey,
      baselineRemainingQuantity: Number(medicine.baselineRemainingQuantity),
      baselineDate: medicine.baselineDate.toISOString(),
      dailyConsumptionQuantity: Number(medicine.dailyConsumptionQuantity),
      unitsPerBox: Number(medicine.unitsPerBox),
      archivedAt: medicine.archivedAt?.toISOString() ?? null,
      lastUpdatedBy: medicine.lastUpdatedByUser
        ? {
            id: medicine.lastUpdatedByUser.id,
            nickname: medicine.lastUpdatedByUser.nickname
          }
        : null,
      createdAt: medicine.createdAt.toISOString(),
      updatedAt: medicine.updatedAt.toISOString()
    }
  }
}
