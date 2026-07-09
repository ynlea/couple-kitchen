import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  CreateHealthCyclePeriodDto,
  DailyBriefingResponseDto,
  DailyLogOptionsResponseDto,
  DateQueryDto,
  DeletePeriodResponseDto,
  ForecastQueryDto,
  HealthCycleDailyLogResponseDto,
  HealthCycleForecastResponseDto,
  HealthCyclePeriodResponseDto,
  HealthCycleSettingsResponseDto,
  HealthCycleTrendsResponseDto,
  LogDateQueryDto,
  QuickHealthCycleDailyLogDto,
  ReminderQueryDto,
  UpcomingRemindersResponseDto,
  UpdateHealthCyclePeriodDto,
  UpdateHealthCycleSettingsDto,
  UpsertHealthCycleDailyLogDto,
  WeightSummaryResponseDto
} from './dto/health-cycle.dto'
import { HealthCycleService } from './health-cycle.service'

@ApiTags('health-cycle')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('health-cycle')
export class HealthCycleController {
  constructor (private readonly healthCycleService: HealthCycleService) {}

  @Get('daily-briefing')
  @ApiOkResponse({ type: DailyBriefingResponseDto })
  getDailyBriefing (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: DateQueryDto
  ): Promise<DailyBriefingResponseDto> {
    return this.healthCycleService.getDailyBriefing(user.id, query.date)
  }

  @Post('daily-logs/quick')
  @ApiCreatedResponse({ type: HealthCycleDailyLogResponseDto })
  quickUpsertDailyLog (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: QuickHealthCycleDailyLogDto
  ): Promise<HealthCycleDailyLogResponseDto> {
    return this.healthCycleService.quickUpsertDailyLog(user.id, dto)
  }

  @Get('daily-logs/options')
  @ApiOkResponse({ type: DailyLogOptionsResponseDto })
  getDailyLogOptions (): DailyLogOptionsResponseDto {
    return this.healthCycleService.getDailyLogOptions()
  }

  @Get('daily-logs/weight/summary')
  @ApiOkResponse({ type: WeightSummaryResponseDto })
  getWeightSummary (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: LogDateQueryDto
  ): Promise<WeightSummaryResponseDto> {
    return this.healthCycleService.getWeightSummary(user.id, query.logDate)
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

  @Get('periods')
  @ApiOkResponse({ type: [HealthCyclePeriodResponseDto] })
  listPeriods (@CurrentUser() user: AuthenticatedUser): Promise<HealthCyclePeriodResponseDto[]> {
    return this.healthCycleService.listPeriods(user.id)
  }

  @Post('periods')
  @ApiCreatedResponse({ type: HealthCyclePeriodResponseDto })
  createPeriod (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateHealthCyclePeriodDto
  ): Promise<HealthCyclePeriodResponseDto> {
    return this.healthCycleService.createPeriod(user.id, dto)
  }

  @Patch('periods/:periodId')
  @ApiOkResponse({ type: HealthCyclePeriodResponseDto })
  updatePeriod (
    @CurrentUser() user: AuthenticatedUser,
    @Param('periodId') periodId: string,
    @Body() dto: UpdateHealthCyclePeriodDto
  ): Promise<HealthCyclePeriodResponseDto> {
    return this.healthCycleService.updatePeriod(user.id, periodId, dto)
  }

  @Delete('periods/:periodId')
  @ApiOkResponse({ type: DeletePeriodResponseDto })
  deletePeriod (
    @CurrentUser() user: AuthenticatedUser,
    @Param('periodId') periodId: string
  ): Promise<DeletePeriodResponseDto> {
    return this.healthCycleService.deletePeriod(user.id, periodId)
  }

  @Get('forecast')
  @ApiOkResponse({ type: HealthCycleForecastResponseDto })
  getForecast (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ForecastQueryDto
  ): Promise<HealthCycleForecastResponseDto> {
    return this.healthCycleService.getForecast(user.id, query)
  }

  @Get('reminders/upcoming')
  @ApiOkResponse({ type: UpcomingRemindersResponseDto })
  getUpcomingReminders (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ReminderQueryDto
  ): Promise<UpcomingRemindersResponseDto> {
    return this.healthCycleService.getUpcomingReminders(user.id, query)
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
