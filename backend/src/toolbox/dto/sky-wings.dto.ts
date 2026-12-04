import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator'

export const SKY_WING_HISTORY_KINDS = ['run', 'reset', 'adjust'] as const
export type SkyWingHistoryKind = (typeof SKY_WING_HISTORY_KINDS)[number]

export const SKY_WINGS_IMPORT_MODES = ['upload_if_empty', 'merge', 'replace'] as const
export type SkyWingsImportMode = (typeof SKY_WINGS_IMPORT_MODES)[number]

export type SkyWingsImportOutcome = 'uploaded' | 'merged' | 'replaced' | 'conflict'

export class SkyWingAccountDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  id: string

  @ApiProperty()
  @IsString()
  @MaxLength(40)
  name: string

  @ApiProperty({ minimum: 1, maximum: 10000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  baseWings: number

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(120)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  collectedChildIds: string[]

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  createdAt: number

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  updatedAt: number
}

export class SkyWingHistoryEntryDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  id: string

  @ApiProperty({ enum: SKY_WING_HISTORY_KINDS })
  @IsIn(SKY_WING_HISTORY_KINDS)
  kind: SkyWingHistoryKind

  @ApiProperty()
  @IsString()
  @MaxLength(160)
  label: string

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  createdAt: number

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  accountIds?: string[]

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  accountNames?: string[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  detail?: string

  @ApiProperty({ type: [SkyWingAccountDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SkyWingAccountDto)
  accounts: SkyWingAccountDto[]
}

export class SaveSkyWingsStateDto {
  @ApiProperty({ type: [SkyWingAccountDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SkyWingAccountDto)
  accounts: SkyWingAccountDto[]

  @ApiProperty({ type: [SkyWingHistoryEntryDto] })
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SkyWingHistoryEntryDto)
  history: SkyWingHistoryEntryDto[]

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedVersion?: number
}

export class ImportSkyWingsStateDto {
  @ApiProperty({ enum: SKY_WINGS_IMPORT_MODES })
  @IsIn(SKY_WINGS_IMPORT_MODES)
  mode: SkyWingsImportMode

  @ApiProperty({ type: [SkyWingAccountDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SkyWingAccountDto)
  accounts: SkyWingAccountDto[]

  @ApiPropertyOptional({ type: [SkyWingHistoryEntryDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => SkyWingHistoryEntryDto)
  history?: SkyWingHistoryEntryDto[]
}

export class SkyWingsLastUpdatedByDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  nickname: string | null
}

export class SkyWingsStateResponseDto {
  @ApiProperty()
  exists: boolean

  @ApiProperty()
  version: number

  @ApiProperty({ type: [SkyWingAccountDto] })
  accounts: SkyWingAccountDto[]

  @ApiProperty({ type: [SkyWingHistoryEntryDto] })
  history: SkyWingHistoryEntryDto[]

  @ApiProperty({ nullable: true, type: SkyWingsLastUpdatedByDto })
  lastUpdatedBy: SkyWingsLastUpdatedByDto | null

  @ApiProperty({ nullable: true })
  updatedAt: string | null
}

export class ImportSkyWingsResponseDto {
  @ApiProperty({ enum: ['uploaded', 'merged', 'replaced', 'conflict'] })
  outcome: SkyWingsImportOutcome

  @ApiProperty({ type: SkyWingsStateResponseDto })
  state: SkyWingsStateResponseDto
}
