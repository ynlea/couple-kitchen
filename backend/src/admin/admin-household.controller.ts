import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import {
  HouseholdOverviewQueryDto,
  HouseholdOverviewResponseDto,
} from './dto/household-overview.dto'
import { HouseholdOverviewService } from './household-overview.service'

@ApiTags('admin-household')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/household')
export class AdminHouseholdController {
  constructor(
    private readonly householdOverviewService: HouseholdOverviewService,
  ) {}

  @Get('overview')
  @ApiOkResponse({
    description: 'Current household read-only ops overview.',
    type: HouseholdOverviewResponseDto,
  })
  getOverview(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: HouseholdOverviewQueryDto,
  ): Promise<HouseholdOverviewResponseDto> {
    return this.householdOverviewService.getOverview(admin, query.windowDays)
  }
}
