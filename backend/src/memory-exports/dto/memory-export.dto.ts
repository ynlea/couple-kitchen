import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { JournalEventKind } from '@prisma/client'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsString, Matches } from 'class-validator'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export class MemoryExportSelectionDto {
  @ApiProperty({ example: '2026-01-01' }) @IsString() @Matches(DATE_PATTERN) rangeStart!: string
  @ApiProperty({ example: '2026-12-31' }) @IsString() @Matches(DATE_PATTERN) rangeEnd!: string
  @ApiPropertyOptional({ enum: JournalEventKind, isArray: true })
  @Transform(({ value }) => Array.isArray(value) ? [...new Set(value)] : undefined)
  @IsArray() @ArrayMaxSize(4) @IsEnum(JournalEventKind, { each: true }) @IsOptional()
  kinds?: JournalEventKind[]
}
