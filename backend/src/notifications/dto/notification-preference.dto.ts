import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  ValidateNested
} from 'class-validator'
import { NOTIFICATION_KINDS, type NotificationKind } from '../notification-template-registry.service'

const TIME_PATTERN = /^\d{2}:\d{2}$/

export const ANNIVERSARY_REMINDER_OFFSETS = [30, 14, 7, 3, 1, 0] as const
export const PERIOD_START_REMINDER_OFFSETS = [7, 5, 3, 1, 0] as const
export const MEDICINE_REMAINING_DAY_THRESHOLDS = [14, 7, 5, 3, 1] as const
export const NOTIFICATION_SYNC_STATUSES = ['accepted', 'rejected', 'ban', 'filter'] as const
export const NOTIFICATION_WECHAT_STATUSES = ['ready', 'partial', 'depleted', 'blocked', 'missing', 'unknown'] as const

export type NotificationSyncStatus = typeof NOTIFICATION_SYNC_STATUSES[number]
export type NotificationWechatStatus = typeof NOTIFICATION_WECHAT_STATUSES[number]

export class NotificationPreferenceQuietHoursDto {
  @ApiProperty({ example: '22:00' })
  @IsString()
  @Matches(TIME_PATTERN)
  start!: string

  @ApiProperty({ example: '08:00' })
  @IsString()
  @Matches(TIME_PATTERN)
  end!: string
}

export class UpdateNotificationPreferencesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  workTaskEnabled?: boolean

  @ApiPropertyOptional({ type: [Number], enum: ANNIVERSARY_REMINDER_OFFSETS })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(ANNIVERSARY_REMINDER_OFFSETS.length)
  @IsInt({ each: true })
  @IsIn([...ANNIVERSARY_REMINDER_OFFSETS], { each: true })
  anniversaryOffsets?: number[]

  @ApiPropertyOptional({ type: [Number], enum: PERIOD_START_REMINDER_OFFSETS })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PERIOD_START_REMINDER_OFFSETS.length)
  @IsInt({ each: true })
  @IsIn([...PERIOD_START_REMINDER_OFFSETS], { each: true })
  periodStartOffsets?: number[]

  @ApiPropertyOptional({ type: [Number], enum: MEDICINE_REMAINING_DAY_THRESHOLDS })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MEDICINE_REMAINING_DAY_THRESHOLDS.length)
  @IsInt({ each: true })
  @IsIn([...MEDICINE_REMAINING_DAY_THRESHOLDS], { each: true })
  medicineRemainingDays?: number[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  quietHoursEnabled?: boolean

  @ApiPropertyOptional({ type: NotificationPreferenceQuietHoursDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationPreferenceQuietHoursDto)
  quietHours?: NotificationPreferenceQuietHoursDto
}

export class SyncNotificationTemplateStatusDto {
  @ApiProperty({ enum: NOTIFICATION_KINDS })
  @IsIn([...NOTIFICATION_KINDS])
  kind!: NotificationKind

  @ApiProperty({ enum: NOTIFICATION_SYNC_STATUSES })
  @IsIn([...NOTIFICATION_SYNC_STATUSES])
  status!: NotificationSyncStatus
}

export class SyncNotificationPreferencesDto {
  @ApiPropertyOptional({ type: [SyncNotificationTemplateStatusDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncNotificationTemplateStatusDto)
  templateStatuses?: SyncNotificationTemplateStatusDto[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  keepChoice?: boolean
}

export class NotificationPreferenceWechatDto {
  @ApiProperty({ enum: NOTIFICATION_WECHAT_STATUSES })
  status!: NotificationWechatStatus

  @ApiProperty()
  hint!: string

  @ApiProperty()
  keepChoice!: boolean
}

export class NotificationGrantSummaryDto {
  @ApiProperty({ enum: NOTIFICATION_KINDS })
  kind!: NotificationKind

  @ApiProperty()
  templateId!: string

  @ApiProperty({ enum: ['accepted', 'rejected', 'none'] })
  status!: 'accepted' | 'rejected' | 'none'

  @ApiProperty()
  availableCount!: number
}

export class NotificationPreferencesResponseDto {
  @ApiProperty()
  enabled!: boolean

  @ApiProperty()
  effectiveEnabled!: boolean

  @ApiProperty()
  workTaskEnabled!: boolean

  @ApiProperty({ type: [Number] })
  anniversaryOffsets!: number[]

  @ApiProperty({ type: [Number] })
  periodStartOffsets!: number[]

  @ApiProperty({ type: [Number] })
  medicineRemainingDays!: number[]

  @ApiProperty()
  quietHoursEnabled!: boolean

  @ApiProperty({ type: NotificationPreferenceQuietHoursDto })
  quietHours!: NotificationPreferenceQuietHoursDto

  @ApiProperty({ type: NotificationPreferenceWechatDto })
  wechat!: NotificationPreferenceWechatDto

  @ApiProperty({ type: [NotificationGrantSummaryDto] })
  grants!: NotificationGrantSummaryDto[]

  @ApiProperty({ nullable: true })
  wechatSyncedAt!: string | null

  @ApiProperty()
  updatedAt!: string
}
