import { ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength } from 'class-validator'

export class WechatLoginDto {
  @ApiPropertyOptional({
    description: 'WeChat mini-program login code, or mock:<openid> in local mock mode.'
  })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  code?: string

  @ApiPropertyOptional({
    description: 'Local-only openid when AUTH_MOCK_LOGIN_ENABLED=true.'
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  mockOpenid?: string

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
