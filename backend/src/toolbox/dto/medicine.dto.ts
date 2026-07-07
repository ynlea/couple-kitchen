import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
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
