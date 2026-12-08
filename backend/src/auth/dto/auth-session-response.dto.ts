import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { HouseholdRole, PlatformRole } from '@prisma/client'

export class UserSummaryDto {
  @ApiProperty()
  id: string

  @ApiPropertyOptional({ nullable: true })
  nickname: string | null

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null

  @ApiPropertyOptional({ nullable: true })
  email: string | null

  @ApiPropertyOptional({ nullable: true })
  emailVerifiedAt: string | null

  @ApiPropertyOptional({ enum: PlatformRole })
  platformRole?: PlatformRole
}

export class HouseholdSummaryDto {
  @ApiProperty()
  id: string

  @ApiPropertyOptional({ nullable: true })
  name: string | null

  @ApiProperty({ enum: HouseholdRole })
  role: HouseholdRole

  @ApiProperty()
  inviteCode: string
}

export class SessionFeatureFlagsDto {
  @ApiProperty()
  sharingEnabled: boolean
}

export class SessionSummaryDto {
  @ApiProperty({ type: UserSummaryDto })
  user: UserSummaryDto

  @ApiPropertyOptional({ type: HouseholdSummaryDto, nullable: true })
  household: HouseholdSummaryDto | null

  @ApiPropertyOptional({ type: SessionFeatureFlagsDto })
  features?: SessionFeatureFlagsDto
}

export class AuthSessionResponseDto extends SessionSummaryDto {
  @ApiProperty()
  accessToken: string
}
