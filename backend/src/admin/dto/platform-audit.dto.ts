import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min
} from 'class-validator'

export class PlatformAuditQueryDto {
  @ApiPropertyOptional({ description: 'Filter by exact actor user id' })
  @IsOptional()
  @IsString()
  actorUserId?: string

  @ApiPropertyOptional({ description: 'Filter by exact target user id' })
  @IsOptional()
  @IsString()
  targetUserId?: string

  @ApiPropertyOptional({
    description: 'Filter by exact action, e.g. grant_platform_admin'
  })
  @IsOptional()
  @IsString()
  action?: string

  @ApiPropertyOptional({
    description: 'ISO datetime, inclusive lower bound on createdAt'
  })
  @IsOptional()
  @IsDateString()
  from?: string

  @ApiPropertyOptional({
    description: 'ISO datetime, inclusive upper bound on createdAt'
  })
  @IsOptional()
  @IsDateString()
  to?: string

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

export class PlatformAuditActorDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  nickname: string | null

  @ApiProperty({ nullable: true })
  email: string | null
}

export class PlatformAuditTargetDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  nickname: string | null

  @ApiProperty({ nullable: true })
  email: string | null
}

export class PlatformAuditLogItemDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  action: string

  @ApiProperty({ nullable: true })
  fromValue: string | null

  @ApiProperty({ nullable: true })
  toValue: string | null

  @ApiProperty({ nullable: true })
  ip: string | null

  @ApiProperty({ nullable: true })
  userAgent: string | null

  @ApiProperty({ type: PlatformAuditActorDto })
  actor: PlatformAuditActorDto

  @ApiProperty({ type: PlatformAuditTargetDto, nullable: true })
  target: PlatformAuditTargetDto | null
}

export class PlatformAuditListResponseDto {
  @ApiProperty({ type: [PlatformAuditLogItemDto] })
  items: PlatformAuditLogItemDto[]

  @ApiProperty()
  total: number

  @ApiProperty()
  page: number

  @ApiProperty()
  pageSize: number
}