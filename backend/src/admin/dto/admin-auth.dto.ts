import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { PlatformRole } from '@prisma/client'
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class AdminEmailLoginDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(254)
  email: string

  @ApiProperty()
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  password: string
}

export class AdminMockLoginDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  mockOpenid?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  code?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  nickname?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  avatarUrl?: string
}

export class AdminUserDto {
  @ApiProperty()
  id: string

  @ApiPropertyOptional({ nullable: true })
  nickname: string | null

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null

  @ApiPropertyOptional({ nullable: true })
  email: string | null
}

export class AdminHouseholdDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  name: string | null

  @ApiProperty()
  inviteCode: string

  @ApiPropertyOptional()
  role?: string
}

export class AdminSessionResponseDto {
  @ApiProperty()
  accessToken: string

  @ApiProperty({ type: AdminUserDto })
  user: AdminUserDto

  @ApiProperty({ type: AdminHouseholdDto })
  household: AdminHouseholdDto

  @ApiProperty({ enum: PlatformRole })
  platformRole: PlatformRole
}

export class AdminSessionMeResponseDto {
  @ApiProperty({ type: AdminUserDto })
  user: AdminUserDto

  @ApiProperty({ type: AdminHouseholdDto })
  household: AdminHouseholdDto

  @ApiProperty({ enum: PlatformRole })
  platformRole: PlatformRole
}

export class CreateLoginTicketResponseDto {
  @ApiProperty()
  ticketId: string

  @ApiProperty()
  expiresAt: string

  @ApiProperty({ description: 'Payload encoded into the QR code.' })
  qrPayload: string
}

export class LoginTicketStatusResponseDto {
  @ApiProperty()
  ticketId: string

  @ApiProperty({ enum: ['pending', 'confirmed', 'expired', 'rejected', 'consumed'] })
  status: 'pending' | 'confirmed' | 'expired' | 'rejected' | 'consumed'

  @ApiPropertyOptional({ nullable: true })
  rejectReason?: string | null

  @ApiPropertyOptional()
  accessToken?: string

  @ApiPropertyOptional({ type: AdminUserDto })
  user?: AdminUserDto

  @ApiPropertyOptional({ type: AdminHouseholdDto })
  household?: AdminHouseholdDto

  @ApiPropertyOptional({ enum: PlatformRole })
  platformRole?: PlatformRole

  @ApiProperty()
  expiresAt: string
}

export class ConfirmLoginTicketResponseDto {
  @ApiProperty()
  ticketId: string

  @ApiProperty({ enum: ['confirmed', 'rejected'] })
  status: 'confirmed' | 'rejected'

  @ApiPropertyOptional({ nullable: true })
  rejectReason?: string | null
}

export class PlatformOverviewResponseDto {
  @ApiProperty()
  userCount: number

  @ApiProperty()
  householdCount: number

  @ApiProperty()
  membershipCount: number

  @ApiProperty()
  recentUsers: number

  @ApiProperty()
  recentHouseholds: number

  @ApiProperty({ description: 'Users with a bound email address' })
  boundEmailUserCount: number

  @ApiProperty({ description: 'Users with platform_role=admin in DB (env whitelist excluded)' })
  dbAdminCount: number

  @ApiProperty({ description: 'Orders created within the recent window' })
  recentOrderCount: number

  @ApiProperty({ description: 'Distinct households with orders in the recent window' })
  recentActiveHouseholdCount: number

  @ApiProperty()
  windowDays: number
}
