import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class SendEmailCodeDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email: string
}

export class ConfirmBindEmailDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email: string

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

export class ResetPasswordDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email: string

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

export class RegisterEmailDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email: string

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  nickname?: string
}

export class EmailCodeSentResponseDto {
  @ApiProperty()
  expiresInSeconds: number
}

export class BindEmailResponseDto {
  @ApiProperty()
  email: string

  @ApiProperty()
  emailVerifiedAt: string
}
