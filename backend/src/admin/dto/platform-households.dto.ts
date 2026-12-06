import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { HouseholdRole } from '@prisma/client'
import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator'
import { HouseholdStorageSummaryDto } from '../../uploads/dto/household-storage.dto'

export class PlatformHouseholdsQueryDto {
  @ApiPropertyOptional({ description: 'Search by name, invite code, or exact id' })
  @IsOptional()
  @IsString()
  query?: string

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1

  @ApiPropertyOptional({ default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize?: number = 20
}

export class PlatformHouseholdItemDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  name: string | null

  @ApiProperty()
  inviteCode: string

  @ApiProperty()
  timezone: string

  @ApiProperty()
  memberCount: number

  @ApiPropertyOptional({ type: HouseholdStorageSummaryDto })
  storage?: HouseholdStorageSummaryDto

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class PlatformHouseholdsListResponseDto {
  @ApiProperty({ type: [PlatformHouseholdItemDto] })
  items: PlatformHouseholdItemDto[]

  @ApiProperty()
  total: number

  @ApiProperty()
  page: number

  @ApiProperty()
  pageSize: number
}

export class PlatformHouseholdMemberDto {
  @ApiProperty()
  userId: string

  @ApiProperty({ nullable: true })
  nickname: string | null

  @ApiProperty({ nullable: true })
  email: string | null

  @ApiProperty({ enum: HouseholdRole })
  role: HouseholdRole

  @ApiProperty()
  joinedAt: string
}

export class PlatformHouseholdDetailDto extends PlatformHouseholdItemDto {
  @ApiProperty({ type: [PlatformHouseholdMemberDto] })
  members: PlatformHouseholdMemberDto[]

  @ApiProperty({ description: 'Total order count for triage' })
  orderCount: number
}

export class UpdatePlatformHouseholdStorageQuotaDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Custom household storage quota in MB (null to reset to default 800 MB)'
  })
  @ValidateIf((_, value) => value !== null)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(102400)
  quotaMb: number | null

  @ApiPropertyOptional({ description: 'Audit note for this quota adjustment' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string
}

export class UpdatePlatformHouseholdStorageQuotaResponseDto {
  @ApiProperty()
  householdId: string

  @ApiProperty({ type: HouseholdStorageSummaryDto })
  storage: HouseholdStorageSummaryDto
}
