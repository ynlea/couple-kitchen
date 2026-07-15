import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional } from 'class-validator'

export const HOUSEHOLD_OVERVIEW_WINDOW_DAYS = [7, 30] as const
export type HouseholdOverviewWindowDays =
  (typeof HOUSEHOLD_OVERVIEW_WINDOW_DAYS)[number]

export class HouseholdOverviewQueryDto {
  @ApiPropertyOptional({
    enum: HOUSEHOLD_OVERVIEW_WINDOW_DAYS,
    default: 7,
    description: 'Recent activity window in days. Allowed: 7 or 30.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([...HOUSEHOLD_OVERVIEW_WINDOW_DAYS])
  windowDays?: number
}

export class HouseholdOverviewHouseholdDto {
  @ApiProperty()
  id: string

  @ApiProperty({ nullable: true })
  name: string | null
}

export class HouseholdOverviewMenuDto {
  @ApiProperty()
  activeDishCount: number

  @ApiProperty()
  visibleDishCount: number

  @ApiProperty()
  missingImageCount: number

  @ApiProperty()
  activeCategoryCount: number
}

export class HouseholdOverviewOrdersDto {
  @ApiProperty({ description: 'pending + cooking' })
  openCount: number

  @ApiProperty({ description: 'done within window (by updatedAt)' })
  completedInWindow: number
}

export class HouseholdOverviewWeeklyJournalDto {
  @ApiProperty({ enum: ['current', 'frozen', 'none'] })
  status: 'current' | 'frozen' | 'none'

  @ApiProperty({ nullable: true })
  weekStart: string | null

  @ApiProperty({ nullable: true })
  titleHint: string | null
}

export class HouseholdOverviewLifeDto {
  @ApiProperty()
  journalEventCountInWindow: number

  @ApiProperty({ type: HouseholdOverviewWeeklyJournalDto })
  weeklyJournal: HouseholdOverviewWeeklyJournalDto
}

export class HouseholdOverviewTodosDto {
  @ApiProperty()
  activeNoteCount: number

  @ApiProperty({ description: 'Reminders that are due or overdue' })
  reminderDueCount: number
}

export class HouseholdOverviewMedicinesDto {
  @ApiProperty()
  lowStockCount: number

  @ApiProperty()
  purchaseNeededCount: number
}

export class HouseholdOverviewCycleDto {
  @ApiProperty({ nullable: true })
  summary: string | null

  @ApiProperty({ nullable: true })
  primaryReminder: string | null
}

export class HouseholdOverviewHealthDto {
  @ApiProperty({ type: HouseholdOverviewMedicinesDto })
  medicines: HouseholdOverviewMedicinesDto

  @ApiProperty({ type: HouseholdOverviewCycleDto })
  cycle: HouseholdOverviewCycleDto
}

export class HouseholdOverviewAttentionItemDto {
  @ApiProperty()
  id: string

  @ApiProperty({ enum: ['menu', 'order', 'note', 'medicine'] })
  domain: 'menu' | 'order' | 'note' | 'medicine'

  @ApiProperty()
  title: string

  @ApiProperty()
  detail: string

  @ApiPropertyOptional({ nullable: true })
  href?: string | null

  @ApiPropertyOptional({ enum: ['info', 'warn'] })
  severity?: 'info' | 'warn'
}

export class HouseholdOverviewActivityItemDto {
  @ApiProperty()
  id: string

  @ApiProperty({ enum: ['order', 'journal', 'note', 'review'] })
  domain: 'order' | 'journal' | 'note' | 'review'

  @ApiProperty()
  title: string

  @ApiPropertyOptional({ nullable: true })
  detail?: string | null

  @ApiProperty()
  occurredAt: string

  @ApiPropertyOptional({ nullable: true })
  href?: string | null
}

export class HouseholdOverviewResponseDto {
  @ApiProperty({ type: HouseholdOverviewHouseholdDto })
  household: HouseholdOverviewHouseholdDto

  @ApiProperty()
  windowDays: number

  @ApiProperty()
  generatedAt: string

  @ApiProperty({ type: HouseholdOverviewMenuDto })
  menu: HouseholdOverviewMenuDto

  @ApiProperty({ type: HouseholdOverviewOrdersDto })
  orders: HouseholdOverviewOrdersDto

  @ApiProperty({ type: HouseholdOverviewLifeDto })
  life: HouseholdOverviewLifeDto

  @ApiProperty({ type: HouseholdOverviewTodosDto })
  todos: HouseholdOverviewTodosDto

  @ApiProperty({ type: HouseholdOverviewHealthDto })
  health: HouseholdOverviewHealthDto

  @ApiProperty({ type: [HouseholdOverviewAttentionItemDto] })
  attention: HouseholdOverviewAttentionItemDto[]

  @ApiProperty({ type: [HouseholdOverviewActivityItemDto] })
  recentActivity: HouseholdOverviewActivityItemDto[]
}
