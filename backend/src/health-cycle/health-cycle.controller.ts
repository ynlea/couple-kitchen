import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  DailyLogOptionsResponseDto,
  DeletePeriodResponseDto,
  HealthCycleCalendarQueryDto,
  HealthCycleCalendarResponseDto,
  HealthCycleDailyLogResponseDto,
  HealthCyclePeriodEventDto,
  HealthCyclePeriodEventResponseDto,
  HealthCycleSettingsResponseDto,
  HealthCycleTrendsResponseDto,
  UpdateHealthCycleSettingsDto,
  UpsertHealthCycleDailyLogDto
} from './dto/health-cycle.dto'
import { HealthCycleService } from './health-cycle.service'

@ApiTags('health-cycle')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('health-cycle')
export class HealthCycleController {
  constructor (private readonly healthCycleService: HealthCycleService) {}

  @Get('calendar')
  @ApiOkResponse({ type: HealthCycleCalendarResponseDto })
  getCalendar (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: HealthCycleCalendarQueryDto
  ): Promise<HealthCycleCalendarResponseDto> {
    return this.healthCycleService.getCalendar(user.id, query)
  }

  @Post('period-events/start')
  @ApiCreatedResponse({ type: HealthCyclePeriodEventResponseDto })
  startPeriodEvent (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: HealthCyclePeriodEventDto
  ): Promise<HealthCyclePeriodEventResponseDto> {
    return this.healthCycleService.startPeriodEvent(user.id, dto)
  }

  @Post('period-events/end')
  @ApiCreatedResponse({ type: HealthCyclePeriodEventResponseDto })
  endPeriodEvent (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: HealthCyclePeriodEventDto
  ): Promise<HealthCyclePeriodEventResponseDto> {
    return this.healthCycleService.endPeriodEvent(user.id, dto)
  }

  @Delete('period-events/:periodId')
  @ApiOkResponse({ type: DeletePeriodResponseDto })
  deletePeriodEvent (
    @CurrentUser() user: AuthenticatedUser,
    @Param('periodId') periodId: string
  ): Promise<DeletePeriodResponseDto> {
    return this.healthCycleService.deletePeriodEvent(user.id, periodId)
  }

  @Get('daily-logs/options')
  @ApiOkResponse({ type: DailyLogOptionsResponseDto })
  getDailyLogOptions (): DailyLogOptionsResponseDto {
    return this.healthCycleService.getDailyLogOptions()
  }

  @Put('daily-logs/:logDate')
  @ApiOkResponse({ type: HealthCycleDailyLogResponseDto })
  upsertDailyLog (
    @CurrentUser() user: AuthenticatedUser,
    @Param('logDate') logDate: string,
    @Body() dto: UpsertHealthCycleDailyLogDto
  ): Promise<HealthCycleDailyLogResponseDto> {
    return this.healthCycleService.upsertDailyLog(user.id, logDate, dto)
  }

  @Get('daily-logs/:logDate')
  @ApiOkResponse({ type: HealthCycleDailyLogResponseDto })
  getDailyLog (
    @CurrentUser() user: AuthenticatedUser,
    @Param('logDate') logDate: string
  ): Promise<HealthCycleDailyLogResponseDto | null> {
    return this.healthCycleService.getDailyLog(user.id, logDate)
  }

  @Get('insights/trends')
  @ApiOkResponse({ type: HealthCycleTrendsResponseDto })
  getTrends (@CurrentUser() user: AuthenticatedUser): Promise<HealthCycleTrendsResponseDto> {
    return this.healthCycleService.getTrends(user.id)
  }

  @Get('settings')
  @ApiOkResponse({ type: HealthCycleSettingsResponseDto })
  getSettings (@CurrentUser() user: AuthenticatedUser): Promise<HealthCycleSettingsResponseDto> {
    return this.healthCycleService.getSettings(user.id)
  }

  @Patch('settings')
  @ApiOkResponse({ type: HealthCycleSettingsResponseDto })
  updateSettings (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateHealthCycleSettingsDto
  ): Promise<HealthCycleSettingsResponseDto> {
    return this.healthCycleService.updateSettings(user.id, dto)
  }
}
