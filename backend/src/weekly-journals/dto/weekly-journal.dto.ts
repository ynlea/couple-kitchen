import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { JournalEventResponseDto } from '../../journal-events/dto/journal-event.dto'

export class WeeklyJournalPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 30, default: 12 })
  @Type(() => Number) @IsInt() @Min(1) @Max(30) @IsOptional()
  limit?: number

  @ApiPropertyOptional()
  @IsString() @MaxLength(512) @IsOptional()
  cursor?: string
}

export class WeeklyJournalEventsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 30 })
  @Type(() => Number) @IsInt() @Min(1) @Max(50) @IsOptional()
  limit?: number

  @ApiPropertyOptional()
  @IsString() @MaxLength(512) @IsOptional()
  cursor?: string
}

export class UpsertWeeklyReflectionDto {
  @ApiPropertyOptional({ enum: ['happy', 'warm', 'calm', 'tired', 'mixed'], nullable: true })
  @IsIn(['happy', 'warm', 'calm', 'tired', 'mixed'])
  @IsOptional()
  mood?: string | null

  @ApiPropertyOptional({ maxLength: 120, nullable: true })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  note?: string | null
}

export class WeeklyJournalStatsDto {
  @ApiProperty()
  events!: number

  @ApiProperty()
  orders!: number

  @ApiProperty()
  reviews!: number

  @ApiProperty()
  wishes!: number

  @ApiProperty()
  photos!: number

  @ApiProperty()
  reactions!: number
}

export class WeeklyJournalReflectionDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  userId!: string

  @ApiPropertyOptional({ nullable: true })
  mood!: string | null

  @ApiPropertyOptional({ nullable: true })
  note!: string | null

  @ApiProperty()
  updatedAt!: string
}

export class WeeklyJournalEventsResponseDto {
  @ApiPropertyOptional({ nullable: true })
  journalId!: string | null

  @ApiProperty()
  weekStart!: string

  @ApiProperty()
  weekEnd!: string

  @ApiProperty()
  timezone!: string

  @ApiProperty({ enum: ['current', 'frozen'] })
  status!: 'current' | 'frozen'

  @ApiProperty({ type: WeeklyJournalStatsDto })
  stats!: WeeklyJournalStatsDto

  @ApiProperty({ type: [WeeklyJournalReflectionDto] })
  reflections!: WeeklyJournalReflectionDto[]

  @ApiProperty({ type: [JournalEventResponseDto] })
  events!: JournalEventResponseDto[]

  @ApiProperty()
  hasMore!: boolean

  @ApiPropertyOptional({ nullable: true })
  nextCursor!: string | null
}
