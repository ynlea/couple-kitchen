import { ApiProperty } from '@nestjs/swagger'
import { IsString, MaxLength, MinLength } from 'class-validator'

export class AdminLoginDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  inviteCode: string

  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  credential: string
}

export class ChangeAdminCredentialDto {
  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  currentCredential: string

  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  nextCredential: string
}

export class AdminCredentialUpdatedResponseDto {
  @ApiProperty()
  updatedAt: string
}

export class AdminHouseholdDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  name: string | null

  @ApiProperty()
  inviteCode: string
}

export class AdminSessionResponseDto {
  @ApiProperty()
  accessToken: string

  @ApiProperty({ type: AdminHouseholdDto })
  household: AdminHouseholdDto
}
