import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { DishReviewRating, HouseholdRole, OrderStatus } from '@prisma/client'
import { UserSummaryDto } from '../../auth/dto/auth-session-response.dto'
import { HouseholdStorageSummaryDto } from '../../uploads/dto/household-storage.dto'

export class HouseholdSpaceHouseholdDto {
  @ApiProperty()
  id: string

  @ApiPropertyOptional({ nullable: true })
  name: string | null

  @ApiProperty({ enum: HouseholdRole })
  role: HouseholdRole

  @ApiProperty()
  inviteCode: string
}

export class HouseholdSpaceMemberDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  userId: string

  @ApiPropertyOptional({ nullable: true })
  nickname: string | null

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null

  @ApiProperty({ enum: HouseholdRole })
  role: HouseholdRole

  @ApiProperty()
  joinedAt: string
}

export class HouseholdSpaceStatsDto {
  @ApiProperty()
  totalOrders: number

  @ApiProperty()
  completedOrders: number

  @ApiProperty()
  totalReviews: number

  @ApiProperty()
  photoReviews: number
}

export class HouseholdSpaceSummaryResponseDto {
  @ApiProperty({ type: UserSummaryDto })
  user: UserSummaryDto

  @ApiProperty({ type: HouseholdSpaceHouseholdDto })
  household: HouseholdSpaceHouseholdDto

  @ApiProperty({ type: [HouseholdSpaceMemberDto] })
  members: HouseholdSpaceMemberDto[]

  @ApiProperty({ type: HouseholdSpaceStatsDto })
  stats: HouseholdSpaceStatsDto

  @ApiPropertyOptional({ type: HouseholdStorageSummaryDto })
  storage?: HouseholdStorageSummaryDto
}

export class HouseholdActivityOrderDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  mealLabel: string

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  submittedAt: string

  @ApiProperty()
  totalPrice: number

  @ApiProperty()
  itemCount: number

  @ApiPropertyOptional({ nullable: true })
  previewImageUrl: string | null

  @ApiPropertyOptional({ nullable: true })
  previewDishName: string | null
}

export class HouseholdActivityReviewDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  dishId: string

  @ApiProperty()
  dishName: string

  @ApiPropertyOptional({ nullable: true })
  dishImageUrl: string | null

  @ApiPropertyOptional({ nullable: true })
  photoUrl: string | null

  @ApiPropertyOptional({ enum: DishReviewRating, nullable: true })
  rating: DishReviewRating | null

  @ApiPropertyOptional({ nullable: true })
  note: string | null

  @ApiProperty()
  updatedAt: string
}

export class HouseholdActivityResponseDto {
  @ApiProperty({ type: [HouseholdActivityOrderDto] })
  recentOrders: HouseholdActivityOrderDto[]

  @ApiProperty({ type: [HouseholdActivityReviewDto] })
  recentReviews: HouseholdActivityReviewDto[]

  @ApiProperty({ type: HouseholdSpaceStatsDto })
  stats: HouseholdSpaceStatsDto
}
