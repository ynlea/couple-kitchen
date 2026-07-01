import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { DishReviewRating } from '@prisma/client'

export class DishReviewResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  orderId: string

  @ApiProperty()
  orderItemId: string

  @ApiProperty()
  dishId: string

  @ApiProperty()
  dishName: string

  @ApiPropertyOptional({ nullable: true })
  dishImageUrl: string | null

  @ApiProperty()
  quantity: number

  @ApiPropertyOptional({ nullable: true })
  photoObjectKey: string | null

  @ApiPropertyOptional({ nullable: true })
  photoUrl: string | null

  @ApiPropertyOptional({ enum: DishReviewRating, nullable: true })
  rating: DishReviewRating | null

  @ApiPropertyOptional({ nullable: true })
  note: string | null

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}
