import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min
} from 'class-validator'

export class MedicineLastUpdatedByDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  nickname: string | null
}

export class MedicineResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  unitLabel: string

  @ApiProperty({ nullable: true, maxLength: 1024 })
  imageUrl: string | null

  @ApiProperty({ nullable: true, maxLength: 512 })
  imageObjectKey: string | null

  @ApiProperty()
  baselineRemainingQuantity: number

  @ApiProperty()
  baselineDate: string

  @ApiProperty()
  dailyConsumptionQuantity: number

  @ApiProperty()
  unitsPerBox: number

  @ApiProperty({ nullable: true })
  archivedAt: string | null

  @ApiProperty({ nullable: true, type: MedicineLastUpdatedByDto })
  lastUpdatedBy: MedicineLastUpdatedByDto | null

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class MedicineCalculatorQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 999, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999)
  targetDays?: number
}

export class MedicineCalculationContextDto {
  @ApiProperty()
  targetDays: number

  @ApiProperty()
  lowStockDays: number

  @ApiProperty({ example: 'Asia/Shanghai' })
  timezone: string

  @ApiProperty({ example: '2026-07-09' })
  businessDate: string

  @ApiProperty()
  calculatedAt: string
}

export class MedicineCalculatorSummaryDto {
  @ApiProperty()
  total: number

  @ApiProperty()
  lowStock: number

  @ApiProperty()
  purchaseNeeded: number

  @ApiProperty()
  totalBoxes: number
}

export class MedicineCalculationDto {
  @ApiProperty()
  estimatedRemainingQuantity: number

  @ApiProperty()
  estimatedDaysRemaining: number

  @ApiProperty()
  unitsNeededForTarget: number

  @ApiProperty()
  boxesToBuy: number

  @ApiProperty()
  isLowStock: boolean
}

export class MedicineCalculatorItemDto extends MedicineResponseDto {
  @ApiProperty({ type: MedicineCalculationDto })
  calculation: MedicineCalculationDto
}

export class MedicineCalculatorResponseDto {
  @ApiProperty({ type: MedicineCalculationContextDto })
  calculationContext: MedicineCalculationContextDto

  @ApiProperty({ type: MedicineCalculatorSummaryDto })
  summary: MedicineCalculatorSummaryDto

  @ApiProperty({ type: [MedicineCalculatorItemDto] })
  list: MedicineCalculatorItemDto[]
}

export class CreateMedicineDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  name: string

  @ApiPropertyOptional({ maxLength: 8 })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  unitLabel?: string

  @ApiProperty({ minimum: 0, maximum: 999999 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999)
  baselineRemainingQuantity: number

  @ApiProperty({ minimum: 0.01, maximum: 999999 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  dailyConsumptionQuantity: number

  @ApiProperty({ minimum: 0.01, maximum: 999999 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  unitsPerBox: number

  @ApiPropertyOptional({ maxLength: 1024, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string | null

  @ApiPropertyOptional({ maxLength: 512, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string | null
}

export class UpdateMedicineDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string

  @ApiPropertyOptional({ maxLength: 8 })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  unitLabel?: string

  @ApiPropertyOptional({ minimum: 0, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999)
  baselineRemainingQuantity?: number

  @ApiPropertyOptional({ minimum: 0.01, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  dailyConsumptionQuantity?: number

  @ApiPropertyOptional({ minimum: 0.01, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  unitsPerBox?: number

  @ApiPropertyOptional({ maxLength: 1024, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string | null

  @ApiPropertyOptional({ maxLength: 512, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string | null
}

export class AdjustMedicineStockDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999)
  actualRemainingQuantity?: number

  @ApiPropertyOptional({ minimum: 0, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999)
  addedBoxes?: number

  @ApiPropertyOptional({ minimum: 0, maximum: 999999 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999999)
  addedUnits?: number
}
