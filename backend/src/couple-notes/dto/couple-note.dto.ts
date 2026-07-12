import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { CoupleNoteVisibility } from '@prisma/client'
import { IsBoolean, IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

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
