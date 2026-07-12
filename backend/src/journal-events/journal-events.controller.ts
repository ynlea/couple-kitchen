import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { JournalEventPageQueryDto, JournalEventPageResponseDto, JournalEventResponseDto, JournalReactionDto, UpsertJournalSupplementDto } from './dto/journal-event.dto'
import { JournalEventsService } from './journal-events.service'

@ApiTags('journal-events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('journal/events')
export class JournalEventsController {
  constructor (private readonly journalEventsService: JournalEventsService) {}

  @Get()
  @ApiOkResponse({ type: JournalEventPageResponseDto })
  list (@CurrentUser() user: AuthenticatedUser, @Query() query: JournalEventPageQueryDto) {
    return this.journalEventsService.listPage(user.id, query)
  }

  @Get('on-this-day')
  @ApiOkResponse({ type: [JournalEventResponseDto] })
  getOnThisDay (@CurrentUser() user: AuthenticatedUser) {
    return this.journalEventsService.getOnThisDay(user.id)
  }

  @Get(':eventId')
  @ApiOkResponse({ type: JournalEventResponseDto })
  get (@CurrentUser() user: AuthenticatedUser, @Param('eventId') eventId: string) {
    return this.journalEventsService.getEvent(user.id, eventId)
  }

  @Put(':eventId/supplement')
  @ApiOkResponse({ type: JournalEventResponseDto })
  upsertSupplement (
    @CurrentUser() user: AuthenticatedUser,
    @Param('eventId') eventId: string,
    @Body() dto: UpsertJournalSupplementDto
  ) {
    return this.journalEventsService.upsertSupplement(user.id, eventId, dto)
  }

  @Delete(':eventId/supplement')
  async deleteSupplement (@CurrentUser() user: AuthenticatedUser, @Param('eventId') eventId: string) {
    await this.journalEventsService.deleteSupplement(user.id, eventId)
    return { deleted: true }
  }

  @Put(':eventId/reaction')
  @ApiOkResponse({ type: JournalEventResponseDto })
  toggleReaction (
    @CurrentUser() user: AuthenticatedUser,
    @Param('eventId') eventId: string,
    @Body() dto: JournalReactionDto
  ) {
    return this.journalEventsService.toggleReaction(user.id, eventId, dto.type)
  }
}
