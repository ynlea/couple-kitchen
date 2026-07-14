import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { PlatformRole } from '@prisma/client'
import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min
} from 'class-validator'

export class PlatformUsersQueryDto {
  @ApiPropertyOptional({ description: 'Search by nickname or email' })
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

export class SetPlatformRoleDto {
  @ApiProperty({ enum: PlatformRole })
  @IsEnum(PlatformRole)
  role!: PlatformRole
}

export class SetPlatformWebLoginDto {
  @ApiProperty({ description: 'Whether Web login should be disabled' })
  @IsBoolean()
  disabled!: boolean
}

export class PlatformUserHouseholdDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  name: string | null
}

export class PlatformUserItemDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  nickname: string | null

  @ApiProperty({ nullable: true })
  email: string | null

  @ApiProperty({ enum: PlatformRole })
  platformRole: PlatformRole

  @ApiProperty({ enum: PlatformRole })
  effectivePlatformRole: PlatformRole

  @ApiProperty({ description: 'Whether DB role can be revoked from this UI' })
  revocable: boolean

  @ApiPropertyOptional({ type: PlatformUserHouseholdDto, nullable: true })
  household: PlatformUserHouseholdDto | null

  @ApiProperty({ nullable: true, description: 'ISO timestamp when Web login was disabled' })
  webLoginDisabledAt: string | null

  @ApiProperty()
  createdAt: string
}

export class PlatformUsersListResponseDto {
  @ApiProperty({ type: [PlatformUserItemDto] })
  items: PlatformUserItemDto[]

  @ApiProperty()
  total: number

  @ApiProperty()
  page: number

  @ApiProperty()
  pageSize: number
}

export class SetPlatformRoleResponseDto {
  @ApiProperty({ type: PlatformUserItemDto })
  user: PlatformUserItemDto
}

export class SetPlatformWebLoginResponseDto {
  @ApiProperty({ type: PlatformUserItemDto })
  user: PlatformUserItemDto
}

export class UnbindEmailDto {
  @ApiProperty({ description: 'Must exactly match the target user email (case-insensitive)' })
  @IsEmail()
  @IsString()
  confirmEmail!: string
}

export class TriggerPasswordResetResponseDto {
  @ApiProperty({ example: true })
  ok: true

  @ApiPropertyOptional({ description: 'Verification code TTL in seconds' })
  expiresInSeconds?: number
}

export class ForceUnbindEmailResponseDto {
  @ApiProperty({ type: PlatformUserItemDto })
  user: PlatformUserItemDto
}
