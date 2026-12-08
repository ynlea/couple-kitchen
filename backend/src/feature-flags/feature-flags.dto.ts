import { ApiProperty } from '@nestjs/swagger'
import { IsBoolean } from 'class-validator'

export class PublicFeatureFlagsDto {
  @ApiProperty({ description: '是否开启共享小家邀请码与菜谱分享能力' })
  sharingEnabled: boolean
}

export class PlatformFeatureFlagsResponseDto extends PublicFeatureFlagsDto {
  @ApiProperty({ nullable: true, description: '最近一次管理员切换开关的时间' })
  updatedAt: string | null
}

export class UpdatePlatformFeatureFlagsDto {
  @ApiProperty({ description: '开启或关闭共享与分享能力' })
  @IsBoolean()
  sharingEnabled: boolean
}
