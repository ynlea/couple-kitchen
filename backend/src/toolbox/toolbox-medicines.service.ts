import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Medicine, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  AdjustMedicineStockDto,
  CreateMedicineDto,
  MedicineResponseDto,
  UpdateMedicineDto
} from './dto/medicine.dto'

const DEFAULT_UNIT_LABEL = '\u7247'
const START_OF_DAY_HOUR = 0

type MedicineRecord = Medicine & {
  lastUpdatedByUser: {
    id: string
    nickname: string | null
  } | null
}

@Injectable()
export class ToolboxMedicinesService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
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

  async createMedicine (userId: string, dto: CreateMedicineDto): Promise<MedicineResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const now = this.startOfToday()
    const medicine = await this.prisma.medicine.create({
      data: {
        householdId: membership.householdId,
        name: this.normalizeName(dto.name),
        unitLabel: this.normalizeUnitLabel(dto.unitLabel),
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

  private getAdjustedRemainingQuantity (medicine: Medicine, dto: AdjustMedicineStockDto) {
    const addedBoxes = dto.addedBoxes ?? 0
    const addedUnits = dto.addedUnits ?? 0

    if (addedBoxes === 0 && addedUnits === 0) {
      throw new BadRequestException('Provide actual remaining quantity or added stock.')
    }

    return this.getEstimatedRemainingQuantity(medicine) + (addedBoxes * Number(medicine.unitsPerBox)) + addedUnits
  }

  private getEstimatedRemainingQuantity (medicine: Medicine) {
    const elapsedDays = this.getElapsedCalendarDays(medicine.baselineDate, this.startOfToday())
    const estimated = Number(medicine.baselineRemainingQuantity) - (elapsedDays * Number(medicine.dailyConsumptionQuantity))
    return Math.max(0, this.roundQuantity(estimated))
  }

  private getElapsedCalendarDays (baselineDate: Date, today: Date) {
    const baseline = new Date(baselineDate)
    baseline.setHours(START_OF_DAY_HOUR, 0, 0, 0)
    return Math.max(0, Math.floor((today.getTime() - baseline.getTime()) / 86400000))
  }

  private startOfToday () {
    const today = new Date()
    today.setHours(START_OF_DAY_HOUR, 0, 0, 0)
    return today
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
