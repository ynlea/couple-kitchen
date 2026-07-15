import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  UpsertWeeklyReflectionDto,
  WeeklyJournalEventsQueryDto,
  WeeklyJournalEventsResponseDto,
  WeeklyJournalPageQueryDto
} from './dto/weekly-journal.dto'
import { WeeklyJournalsService } from './weekly-journals.service'

@ApiTags('weekly-journals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('journal/weekly')
export class WeeklyJournalsController {
  constructor (private readonly service: WeeklyJournalsService) {}
  @Get() list (@CurrentUser() user: AuthenticatedUser, @Query() query: WeeklyJournalPageQueryDto) { return this.service.list(user.id, query) }
  @Get('current-preview') current (@CurrentUser() user: AuthenticatedUser) { return this.service.currentPreview(user.id) }
  @Get('current-events')
  @ApiOkResponse({ type: WeeklyJournalEventsResponseDto })
  currentEvents (@CurrentUser() user: AuthenticatedUser, @Query() query: WeeklyJournalEventsQueryDto) {
    return this.service.currentEvents(user.id, query)
  }
  @Get(':id/events')
  @ApiOkResponse({ type: WeeklyJournalEventsResponseDto })
  journalEvents (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: WeeklyJournalEventsQueryDto
  ) {
    return this.service.journalEvents(user.id, id, query)
  }
  @Get(':id') get (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.service.get(user.id, id) }
  @Put(':id/reflection') reflect (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpsertWeeklyReflectionDto) { return this.service.saveReflection(user.id, id, dto) }
}
