import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { AnniversaryRecurrence } from '@prisma/client'
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator'

export class CreateAnniversaryDto {
  @ApiProperty({ maxLength: 80 }) @IsString() @MaxLength(80) title!: string
  @ApiPropertyOptional({ maxLength: 500 }) @IsString() @MaxLength(500) @IsOptional() description?: string | null
  @ApiProperty({ maxLength: 32 }) @IsString() @MaxLength(32) category!: string
  @ApiProperty({ example: '2020-07-12' }) @IsDateString({ strict: true }) eventDate!: string
  @ApiProperty({ enum: AnniversaryRecurrence }) @IsEnum(AnniversaryRecurrence) recurrence!: AnniversaryRecurrence
  @ApiProperty({ type: [Number] }) @IsArray() @ArrayMaxSize(4) @IsInt({ each: true }) @IsIn([0, 1, 7, 30], { each: true }) reminderOffsets!: number[]
  @ApiPropertyOptional() @IsBoolean() @IsOptional() reminderEnabled?: boolean
}

export class UpdateAnniversaryDto extends PartialType(CreateAnniversaryDto) {
  @ApiProperty() @IsInt() version!: number
}
