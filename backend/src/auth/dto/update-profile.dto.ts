import { Transform } from 'class-transformer'
import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

function trimOptionalString ({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value
}

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Display nickname. When provided, must be 1-64 characters after trim.'
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Transform(trimOptionalString)
  nickname?: string

  @ApiPropertyOptional({
    description: 'Long-lived avatar URL returned by the uploads module.'
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  @Transform(trimOptionalString)
  avatarUrl?: string
}
