import { ApiProperty } from '@nestjs/swagger'
import {
  DishRecipeResponseDto,
  LatestAdjustReviewResponseDto,
} from '../../recipes/dto/recipe.dto'

export class MenuDishResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  description: string

  @ApiProperty()
  imageUrl: string

  @ApiProperty({ type: [String] })
  tags: string[]

  @ApiProperty()
  hasRecipe: boolean

  @ApiProperty({ nullable: true })
  totalMinutes: number | null

  @ApiProperty({ type: [String] })
  ingredientNames: string[]
}

export class MenuDishImageResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  imageUrl: string

  @ApiProperty()
  sortOrder: number
}

export class MenuDishDetailResponseDto extends MenuDishResponseDto {
  @ApiProperty({ type: [MenuDishImageResponseDto] })
  images: MenuDishImageResponseDto[]

  @ApiProperty({ type: DishRecipeResponseDto, nullable: true })
  recipe: DishRecipeResponseDto | null

  @ApiProperty({ type: LatestAdjustReviewResponseDto, nullable: true })
  latestAdjustReview: LatestAdjustReviewResponseDto | null
}

export class MenuCategoryResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty({ type: [MenuDishResponseDto] })
  dishes: MenuDishResponseDto[]
}

export class DishRecipeShareResponseDto {
  @ApiProperty()
  shareToken: string

  @ApiProperty()
  expiresAt: string
}

export class SharedDishRecipeResponseDto extends MenuDishDetailResponseDto {
  @ApiProperty()
  expiresAt: string

  @ApiProperty({ enum: ['household', 'preview'] })
  viewerScope: 'household' | 'preview'
}
