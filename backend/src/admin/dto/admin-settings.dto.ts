import { ApiProperty } from '@nestjs/swagger'
import { IsString, MaxLength, MinLength } from 'class-validator'

export class AdminResetPasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(12)
  code: string

  @ApiProperty()
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  password: string
}
