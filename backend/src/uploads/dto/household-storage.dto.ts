import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { StorageTier } from '@prisma/client'

export class StoragePlanCatalogItemDto {
  @ApiProperty({ enum: StorageTier })
  tier: StorageTier

  @ApiProperty()
  label: string

  @ApiProperty()
  quotaBytes: number

  @ApiProperty()
  monthlyPriceCents: number

  @ApiProperty()
  yearlyPriceCents: number
}

export class HouseholdStorageSummaryDto {
  @ApiProperty()
  usedBytes: number

  @ApiProperty()
  limitBytes: number

  @ApiProperty()
  baseLimitBytes: number

  @ApiProperty()
  bonusBytes: number

  @ApiProperty()
  remainingBytes: number

  @ApiProperty()
  usagePercent: number

  @ApiProperty()
  isNearLimit: boolean

  @ApiProperty()
  isOverLimit: boolean

  @ApiProperty()
  imageCount: number

  @ApiProperty({ enum: StorageTier })
  tier: StorageTier

  @ApiProperty({ enum: StorageTier })
  configuredTier: StorageTier

  @ApiProperty()
  tierLabel: string

  @ApiPropertyOptional({ nullable: true })
  expiresAt: string | null

  @ApiProperty()
  isExpired: boolean

  @ApiProperty({ type: [StoragePlanCatalogItemDto] })
  plans: StoragePlanCatalogItemDto[]
}
