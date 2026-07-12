import { ApiProperty } from '@nestjs/swagger'
import { SubscriptionGrantStatus } from '@prisma/client'
import { IsEnum } from 'class-validator'

export class SaveNotificationSubscriptionGrantDto {
  @ApiProperty({ enum: SubscriptionGrantStatus })
  @IsEnum(SubscriptionGrantStatus)
  status!: SubscriptionGrantStatus
}
