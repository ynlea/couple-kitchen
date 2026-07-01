import { Transform } from 'class-transformer'
import { ApiProperty } from '@nestjs/swagger'
import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class JoinHouseholdDto {
  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(12)
  @Matches(/^[A-Z0-9]+$/)
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  inviteCode: string
}
