import { ApiPropertyOptional } from '@nestjs/swagger'
import { DishReviewRating } from '@prisma/client'
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'

export class UpsertDishReviewDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  photoObjectKey?: string | null

  @ApiPropertyOptional({ enum: DishReviewRating, nullable: true })
  @IsOptional()
  @IsEnum(DishReviewRating)
  rating?: DishReviewRating | null

  @ApiPropertyOptional({ nullable: true, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  note?: string | null
}
