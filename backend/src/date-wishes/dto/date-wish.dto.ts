import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { DateWishStatus } from '@prisma/client'
import { Type } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator'

export class CreateDateWishDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  title!: string

  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  description?: string | null

  @ApiProperty({ maxLength: 32 })
  @IsString()
  @MaxLength(32)
  category!: string

  @ApiPropertyOptional({ maxLength: 32 })
  @IsString()
  @MaxLength(32)
  @IsOptional()
  budgetLevel?: string | null

  @ApiPropertyOptional({ maxLength: 32 })
  @IsString()
  @MaxLength(32)
  @IsOptional()
  timeFrame?: string | null
}

export class UpdateDateWishDto extends CreateDateWishDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number

  @ApiPropertyOptional({ enum: DateWishStatus })
  @IsEnum(DateWishStatus)
  @IsOptional()
  status?: DateWishStatus
}

export class DateWishQueryDto {
  @ApiPropertyOptional({ enum: DateWishStatus })
  @IsEnum(DateWishStatus)
  @IsOptional()
  status?: DateWishStatus

  @ApiPropertyOptional({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  search?: string
}

export class DateWishOrderItemDto {
  @ApiProperty()
  @IsString()
  id!: string

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number
}

export class ReorderDateWishesDto {
  @ApiProperty({ type: [DateWishOrderItemDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => DateWishOrderItemDto)
  items!: DateWishOrderItemDto[]
}
