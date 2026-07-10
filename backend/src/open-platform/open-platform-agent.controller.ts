import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { DailyBriefingResponseDto, DateQueryDto } from '../health-cycle/dto/health-cycle.dto'
import { CurrentOpenClient } from './decorators/current-open-client.decorator'
import { OpenApiKeyGuard } from './guards/open-api-key.guard'
import { OpenPlatformKeyService } from './open-platform-key.service'
import { OpenPlatformQueryService } from './open-platform-query.service'
import { AuthenticatedOpenClient } from './types/authenticated-open-client'

@ApiTags('open-platform-agent')
@ApiBearerAuth()
@UseGuards(OpenApiKeyGuard)
@Controller('open/agent')
export class OpenPlatformAgentController {
  constructor (
    private readonly openPlatformKeyService: OpenPlatformKeyService,
    private readonly openPlatformQueryService: OpenPlatformQueryService
  ) {}

  @Get('health-cycle/daily-briefing')
  @ApiOkResponse({
    description: 'Health-cycle daily briefing for the Open Platform key household.',
    type: DailyBriefingResponseDto
  })
  async getHealthCycleDailyBriefing (
    @CurrentOpenClient() client: AuthenticatedOpenClient,
    @Query() query: DateQueryDto
  ): Promise<DailyBriefingResponseDto> {
    const startedAt = Date.now()
    this.openPlatformKeyService.assertScope(client, 'health-cycle:read')
    const result = await this.openPlatformQueryService.getHealthCycleDailyBriefing(
      client.householdId,
      query.date
    )
    await this.openPlatformKeyService.recordCall({
      keyId: client.keyId,
      householdId: client.householdId,
      method: 'GET',
      path: '/api/v1/open/agent/health-cycle/daily-briefing',
      statusCode: 200,
      durationMs: Date.now() - startedAt
    })
    return result
  }
}

