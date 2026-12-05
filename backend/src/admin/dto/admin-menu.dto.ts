import { Type } from 'class-transformer'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'

export class AdminDishImageResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  imageUrl: string

  @ApiProperty({ nullable: true })
  imageObjectKey: string | null

  @ApiProperty()
  sortOrder: number
}

export class AdminDishImageInputDto {
  @ApiProperty()
  @IsString()
  @MaxLength(1024)
  imageUrl: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string
}

export class AdminDishResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  categoryId: string

  @ApiProperty()
  name: string

  @ApiProperty()
  description: string

  @ApiProperty({ nullable: true })
  imageUrl: string | null

  @ApiProperty({ nullable: true })
  imageObjectKey: string | null

  @ApiProperty({ type: [AdminDishImageResponseDto] })
  images: AdminDishImageResponseDto[]

  @ApiProperty({ type: [String] })
  tags: string[]

  @ApiProperty()
  sortOrder: number

  @ApiProperty()
  isActive: boolean

  @ApiProperty()
  hasRecipe: boolean

  @ApiProperty({ nullable: true })
  archivedAt: string | null

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class AdminCategoryResponseDto {
  @ApiProperty()
  id: string

  @ApiProperty()
  name: string

  @ApiProperty()
  sortOrder: number

  @ApiProperty({ nullable: true })
  archivedAt: string | null

  @ApiProperty({ type: [AdminDishResponseDto] })
  dishes: AdminDishResponseDto[]

  @ApiProperty()
  createdAt: string

  @ApiProperty()
  updatedAt: string
}

export class CreateAdminCategoryDto {
  @ApiProperty()
  @IsString()
  @MaxLength(40)
  name: string

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number
}

export class UpdateAdminCategoryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  name?: string

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  archived?: boolean
}

export class CreateAdminDishDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  categoryId: string

  @ApiProperty()
  @IsString()
  @MaxLength(50)
  name: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(24, { each: true })
  tags?: string[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string

  @ApiPropertyOptional({ type: [AdminDishImageInputDto], maxItems: 6 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => AdminDishImageInputDto)
  images?: AdminDishImageInputDto[]

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean
}

export class UpdateAdminDishDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  categoryId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(24, { each: true })
  tags?: string[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  imageObjectKey?: string

  @ApiPropertyOptional({ type: [AdminDishImageInputDto], maxItems: 6 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => AdminDishImageInputDto)
  images?: AdminDishImageInputDto[]

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  archived?: boolean
}
