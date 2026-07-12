import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { JournalEventKind, JournalEventSourceType, JournalReactionType } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

export class JournalEventPageQueryDto {
  @ApiPropertyOptional({ enum: JournalEventKind })
  @IsOptional()
  @IsEnum(JournalEventKind)
  kind?: JournalEventKind

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  @IsOptional()
  limit?: number

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(512)
  @IsOptional()
  cursor?: string
}

export class UpsertJournalSupplementDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  @IsOptional()
  note?: string | null

  @ApiPropertyOptional({ type: [String], maxItems: 6 })
  @Transform(({ value }) => Array.isArray(value) ? value : [])
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(512, { each: true })
  @IsOptional()
  imageObjectKeys?: string[]
}

export class JournalReactionDto {
  @ApiProperty({ enum: JournalReactionType })
  @IsEnum(JournalReactionType)
  type!: JournalReactionType
}

export class JournalSupplementImageDto {
  @ApiProperty()
  objectKey!: string

  @ApiProperty()
  url!: string

  @ApiProperty()
  sortOrder!: number
}

export class JournalSupplementResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  authorUserId!: string

  @ApiPropertyOptional({ nullable: true })
  note!: string | null

  @ApiProperty({ type: [JournalSupplementImageDto] })
  images!: JournalSupplementImageDto[]

  @ApiProperty()
  createdAt!: string

  @ApiProperty()
  updatedAt!: string
}

export class JournalReactionSummaryDto {
  @ApiProperty({ enum: JournalReactionType })
  type!: JournalReactionType

  @ApiProperty()
  count!: number

  @ApiProperty()
  selectedByCurrentUser!: boolean
}

export class JournalEventResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ enum: JournalEventKind })
  kind!: JournalEventKind

  @ApiProperty({ enum: JournalEventSourceType })
  sourceType!: JournalEventSourceType

  @ApiProperty()
  sourceId!: string

  @ApiProperty()
  occurredAt!: string

  @ApiProperty()
  title!: string

  @ApiPropertyOptional({ nullable: true })
  summary!: string | null

  @ApiProperty({ type: Object })
  payload!: unknown

  @ApiProperty({ type: [JournalSupplementResponseDto] })
  supplements!: JournalSupplementResponseDto[]

  @ApiProperty({ type: [JournalReactionSummaryDto] })
  reactions!: JournalReactionSummaryDto[]
}

export class JournalEventPageResponseDto {
  @ApiProperty({ type: [JournalEventResponseDto] })
  items!: JournalEventResponseDto[]

  @ApiPropertyOptional({ nullable: true })
  nextCursor!: string | null

  @ApiProperty()
  hasMore!: boolean
}
