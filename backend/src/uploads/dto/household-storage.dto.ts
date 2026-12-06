import { ApiProperty } from '@nestjs/swagger'

export class HouseholdStorageSummaryDto {
  @ApiProperty()
  usedBytes: number

  @ApiProperty()
  limitBytes: number

  @ApiProperty()
  defaultLimitBytes: number

  @ApiProperty()
  isCustomQuota: boolean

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
}
