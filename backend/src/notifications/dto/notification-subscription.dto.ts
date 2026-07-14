import { ApiProperty } from '@nestjs/swagger'
import { SubscriptionGrantStatus } from '@prisma/client'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsIn,
  ValidateNested
} from 'class-validator'
import { NOTIFICATION_KINDS, type NotificationKind } from '../notification-template-registry.service'

export class SaveNotificationSubscriptionGrantDto {
  @ApiProperty({ enum: SubscriptionGrantStatus })
  @IsEnum(SubscriptionGrantStatus)
  status!: SubscriptionGrantStatus
}

export class SaveNotificationSubscriptionGrantItemDto {
  @ApiProperty({ enum: NOTIFICATION_KINDS })
  @IsIn([...NOTIFICATION_KINDS])
  kind!: NotificationKind

  @ApiProperty({ enum: SubscriptionGrantStatus })
  @IsEnum(SubscriptionGrantStatus)
  status!: SubscriptionGrantStatus
}

export class SaveNotificationSubscriptionGrantsDto {
  @ApiProperty({ type: [SaveNotificationSubscriptionGrantItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => SaveNotificationSubscriptionGrantItemDto)
  items!: SaveNotificationSubscriptionGrantItemDto[]
}
