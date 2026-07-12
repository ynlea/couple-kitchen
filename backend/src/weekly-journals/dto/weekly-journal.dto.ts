import { ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

export class WeeklyJournalPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 30, default: 12 })
  @Type(() => Number) @IsInt() @Min(1) @Max(30) @IsOptional()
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
