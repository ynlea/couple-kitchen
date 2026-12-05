import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IngredientCategory } from '@prisma/client'
import {
  ArrayMaxSize,
  ArrayMinSize,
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

export class ShoppingListSourceEntryDto {
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  orderId?: string | null

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dishId?: string | null

  @ApiProperty()
  @IsString()
  @MaxLength(60)
  dishName: string

  @ApiPropertyOptional({ nullable: true })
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
}

export class ShoppingListItemResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty({ enum: IngredientCategory })
  category: IngredientCategory

  @ApiProperty({ nullable: true })
  quantity: number | null

  @ApiProperty({ nullable: true })
  unit: string | null

  @ApiProperty({ nullable: true })
  quantityText: string | null

  @ApiProperty({ nullable: true })
  note: string | null

  @ApiProperty()
  isChecked: boolean

  @ApiProperty({ nullable: true })
  checkedAt: string | null

  @ApiProperty()
  isManual: boolean

  @ApiProperty({ type: [ShoppingListSourceEntryDto] })
  sourceEntries: ShoppingListSourceEntryDto[]

  @ApiProperty()
  sortOrder: number

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class ShoppingListResponseDto {
  @ApiProperty({ type: [ShoppingListItemResponseDto] })
  items: ShoppingListItemResponseDto[]

  @ApiProperty()
  uncheckedCount: number

  @ApiProperty()
  checkedCount: number

  @ApiProperty()
  totalCount: number
}

export class PreviewShoppingListDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  orderId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dishId?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  servings?: number
}

export class PreviewShoppingListCandidateDto {
  @ApiProperty()
  key: string

  @ApiProperty()
  name: string

  @ApiProperty({ enum: IngredientCategory })
  category: IngredientCategory

  @ApiProperty({ nullable: true })
  quantity: number | null

  @ApiProperty({ nullable: true })
  unit: string | null

  @ApiProperty({ nullable: true })
  quantityText: string | null

  @ApiProperty({ nullable: true })
  prepNote: string | null

  @ApiProperty()
  isOptional: boolean

  @ApiProperty()
  defaultSelected: boolean

  @ApiProperty({ type: [ShoppingListSourceEntryDto] })
  sourceEntries: ShoppingListSourceEntryDto[]
}

export class PreviewShoppingListResponseDto {
  @ApiProperty()
  sourceLabel: string

  @ApiProperty()
  alreadyImportedOrder: boolean

  @ApiProperty({ type: [String] })
  dishesWithoutRecipe: string[]

  @ApiProperty({ type: [PreviewShoppingListCandidateDto] })
  items: PreviewShoppingListCandidateDto[]
}

export class ImportShoppingListItemInputDto {
  @ApiProperty()
  @IsString()
  @MaxLength(60)
  name: string

  @ApiPropertyOptional({ enum: IngredientCategory })
  @IsOptional()
  @IsEnum(IngredientCategory)
  category?: IngredientCategory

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
  note?: string | null

  @ApiPropertyOptional({ type: [ShoppingListSourceEntryDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ShoppingListSourceEntryDto)
  sourceEntries?: ShoppingListSourceEntryDto[]
}

export class ImportShoppingListDto {
  @ApiProperty({ type: [ImportShoppingListItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ImportShoppingListItemInputDto)
  items: ImportShoppingListItemInputDto[]
}

export class CreateShoppingListItemDto {
  @ApiProperty()
  @IsString()
  @MaxLength(60)
  name: string

  @ApiPropertyOptional({ enum: IngredientCategory })
  @IsOptional()
  @IsEnum(IngredientCategory)
  category?: IngredientCategory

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
  note?: string | null
}

export class UpdateShoppingListItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string

  @ApiPropertyOptional({ enum: IngredientCategory })
  @IsOptional()
  @IsEnum(IngredientCategory)
  category?: IngredientCategory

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
  note?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isChecked?: boolean
}
