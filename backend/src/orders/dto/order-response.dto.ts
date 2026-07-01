import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { OrderStatus } from '@prisma/client'
import { DishReviewResponseDto } from '../../dish-reviews/dto/dish-review-response.dto'

export class OrderItemResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  dishId: string

  @ApiProperty()
  name: string

  @ApiPropertyOptional({ nullable: true })
  imageUrl: string | null

  @ApiProperty()
  quantity: number

  @ApiProperty()
  unitPrice: number

  @ApiPropertyOptional({ type: DishReviewResponseDto, nullable: true })
  review: DishReviewResponseDto | null
}

export class OrderResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  submittedAt: string

  @ApiProperty()
  mealLabel: string

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus

  @ApiPropertyOptional({ nullable: true })
  note: string | null

  @ApiProperty()
  totalPrice: number

  @ApiProperty({ type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[]
}
