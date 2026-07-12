import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { DishReviewRating } from '@prisma/client'
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { DishReviewResponseDto } from './dish-review-response.dto'

export class DishReviewSummaryQueryDto {
  @ApiPropertyOptional({ default: 3, minimum: 1, maximum: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  recentLimit?: number
}

export class DishReviewPageQueryDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string

  @ApiPropertyOptional({ enum: DishReviewRating })
  @IsOptional()
  @IsEnum(DishReviewRating)
  rating?: DishReviewRating
}

export class DishReviewSummaryCountsDto {
  @ApiProperty()
  total: number

  @ApiProperty()
  like: number

  @ApiProperty()
  normal: number

  @ApiProperty()
  adjust: number
}

export class DishReviewSummaryResponseDto {
  @ApiProperty({ type: DishReviewSummaryCountsDto })
  summary: DishReviewSummaryCountsDto

  @ApiProperty({ type: [DishReviewResponseDto] })
  recent: DishReviewResponseDto[]
}

export class DishReviewPageResponseDto {
  @ApiProperty({ type: [DishReviewResponseDto] })
  items: DishReviewResponseDto[]

  @ApiProperty({ nullable: true })
  nextCursor: string | null

  @ApiProperty()
  hasMore: boolean
}
