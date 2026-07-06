import { ApiProperty } from '@nestjs/swagger'
import { IsString, MaxLength, MinLength } from 'class-validator'

export class SetAdminCredentialDto {
  @ApiProperty({
    minLength: 4,
    maxLength: 64
  })
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  credential: string
}

export class AdminCredentialResponseDto {
  @ApiProperty()
  updatedAt: string
}
