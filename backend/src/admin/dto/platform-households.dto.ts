import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { HouseholdRole } from '@prisma/client'
import { Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator'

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
