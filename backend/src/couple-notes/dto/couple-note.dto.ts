import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { CoupleNoteRemindAudience, CoupleNoteVisibility } from '@prisma/client'
import { IsBoolean, IsDateString, IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator'

export const COUPLE_NOTE_CATEGORIES = ['food', 'gift', 'size', 'habit', 'important', 'other'] as const

export class CreateCoupleNoteDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  title!: string

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  content!: string

  @ApiProperty({ enum: COUPLE_NOTE_CATEGORIES })
  @IsIn(COUPLE_NOTE_CATEGORIES)
  category!: string

  @ApiProperty({ enum: CoupleNoteVisibility, default: CoupleNoteVisibility.shared })
  @IsEnum(CoupleNoteVisibility)
  visibility!: CoupleNoteVisibility

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  pinned?: boolean

  @ApiPropertyOptional({ example: '2026-07-20', nullable: true })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsDateString({ strict: true })
  @IsOptional()
  remindDate?: string | null

  @ApiPropertyOptional({ example: '09:00', nullable: true })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  @IsOptional()
  remindTime?: string | null

  @ApiPropertyOptional({ enum: CoupleNoteRemindAudience, nullable: true })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsEnum(CoupleNoteRemindAudience)
  @IsOptional()
  remindAudience?: CoupleNoteRemindAudience | null
}

export class UpdateCoupleNoteDto extends PartialType(CreateCoupleNoteDto) {}

export class CoupleNoteQueryDto {
  @ApiPropertyOptional({ enum: COUPLE_NOTE_CATEGORIES })
  @IsIn(COUPLE_NOTE_CATEGORIES)
  @IsOptional()
  category?: string

  @ApiPropertyOptional({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  search?: string
}
