import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IngredientCategory, RecipeDifficulty } from '@prisma/client'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'

export class DishRecipeIngredientResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  groupName: string | null

  @ApiProperty()
  name: string

  @ApiProperty({ nullable: true })
  quantity: number | null

  @ApiProperty({ nullable: true })
  unit: string | null

  @ApiProperty({ nullable: true })
  quantityText: string | null

  @ApiProperty({ nullable: true })
  prepNote: string | null

  @ApiProperty({ enum: IngredientCategory })
  category: IngredientCategory

  @ApiProperty()
  isOptional: boolean

  @ApiProperty()
  sortOrder: number
}

export class DishRecipeStepResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  sectionName: string | null

  @ApiProperty()
  instruction: string

  @ApiProperty({ nullable: true })
  imageUrl: string | null

  @ApiProperty({ nullable: true })
  imageObjectKey: string | null

  @ApiProperty({ nullable: true })
  tip: string | null

  @ApiProperty({ nullable: true })
  durationSeconds: number | null

  @ApiProperty()
  sortOrder: number
}

export class DishRecipeResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  dishId: string

  @ApiProperty()
  version: number

  @ApiProperty()
  servings: number

  @ApiProperty({ nullable: true })
  prepMinutes: number | null

  @ApiProperty({ nullable: true })
  cookMinutes: number | null

  @ApiProperty({ nullable: true })
  totalMinutes: number | null

  @ApiProperty({ enum: RecipeDifficulty, nullable: true })
  difficulty: RecipeDifficulty | null

  @ApiProperty({ nullable: true })
  sourceName: string | null

  @ApiProperty({ nullable: true })
  sourceUrl: string | null

  @ApiProperty({ nullable: true })
  notes: string | null

  @ApiProperty({ type: [DishRecipeIngredientResponseDto] })
  ingredients: DishRecipeIngredientResponseDto[]

  @ApiProperty({ type: [DishRecipeStepResponseDto] })
  steps: DishRecipeStepResponseDto[]

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class AdminDishRecipeEnvelopeResponseDto {
  @ApiProperty()
  dishId: string

  @ApiProperty()
  dishName: string

  @ApiProperty({ type: DishRecipeResponseDto, nullable: true })
  recipe: DishRecipeResponseDto | null
}

export class LatestAdjustReviewResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  orderId: string

  @ApiProperty()
  note: string

  @ApiProperty()
  updatedAt: string
}

export class OrderCookingPackItemResponseDto {
  @ApiProperty()
  orderItemId: string

  @ApiProperty()
  dishId: string

  @ApiProperty()
  dishName: string

  @ApiProperty({ nullable: true })
  dishImageUrl: string | null

  @ApiProperty()
  dishDescription: string

  @ApiProperty({ type: [String] })
  dishTags: string[]

  @ApiProperty()
  quantity: number

  @ApiProperty({ type: DishRecipeResponseDto, nullable: true })
  recipe: DishRecipeResponseDto | null

  @ApiProperty({ type: LatestAdjustReviewResponseDto, nullable: true })
  latestAdjustReview: LatestAdjustReviewResponseDto | null
}

export class OrderCookingPackResponseDto {
  @ApiProperty()
  orderId: string

  @ApiProperty()
  mealLabel: string

  @ApiProperty()
  status: string

  @ApiProperty({ nullable: true })
  note: string | null

  @ApiProperty({ type: [OrderCookingPackItemResponseDto] })
  items: OrderCookingPackItemResponseDto[]
}

export class UpsertDishRecipeIngredientDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  groupName?: string | null

  @ApiProperty()
  @IsString()
  @MaxLength(60)
  name: string

  @ApiPropertyOptional({ nullable: true, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  quantity?: number | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  quantityText?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  prepNote?: string | null

  @ApiPropertyOptional({ enum: IngredientCategory })
  @IsOptional()
  @IsEnum(IngredientCategory)
  category?: IngredientCategory

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean
}

export class UpsertDishRecipeStepDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  sectionName?: string | null

  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  instruction: string

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  tip?: string | null

  @ApiPropertyOptional({ nullable: true, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSeconds?: number | null
}

export class UpsertDishRecipeDto {
  @ApiPropertyOptional({
    description:
      'Optimistic concurrency lock version. Omit or pass 0 when creating; pass current version when updating.',
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedVersion?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  servings?: number

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 1440 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1440)
  prepMinutes?: number | null

  @ApiPropertyOptional({ nullable: true, minimum: 0, maximum: 1440 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1440)
  cookMinutes?: number | null

  @ApiPropertyOptional({ enum: RecipeDifficulty, nullable: true })
  @IsOptional()
  @IsEnum(RecipeDifficulty)
  difficulty?: RecipeDifficulty | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sourceName?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  sourceUrl?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null

  @ApiProperty({ type: [UpsertDishRecipeIngredientDto] })
  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => UpsertDishRecipeIngredientDto)
  ingredients: UpsertDishRecipeIngredientDto[]

  @ApiProperty({ type: [UpsertDishRecipeStepDto] })
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => UpsertDishRecipeStepDto)
  steps: UpsertDishRecipeStepDto[]
}
