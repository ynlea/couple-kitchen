import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { HouseholdSummaryDto } from '../auth/dto/auth-session-response.dto'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { HouseholdStorageSummaryDto } from '../uploads/dto/household-storage.dto'
import { CreateHouseholdDto } from './dto/create-household.dto'
import {
  HouseholdActivityResponseDto,
  HouseholdSpaceSummaryResponseDto
} from './dto/household-space-response.dto'
import { JoinHouseholdDto } from './dto/join-household.dto'
import { TransferHouseholdOwnershipDto } from './dto/transfer-household-ownership.dto'
import { HouseholdsService } from './households.service'

@ApiTags('households')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('households')
export class HouseholdsController {
  constructor (private readonly householdsService: HouseholdsService) {}

  @Post()
  @ApiCreatedResponse({
    description: 'Created current household for the authenticated user.',
    type: HouseholdSummaryDto
  })
  createHousehold (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateHouseholdDto
  ): Promise<HouseholdSummaryDto> {
    return this.householdsService.createHousehold(user.id, dto)
  }

  @Get('current')
  @ApiOkResponse({
    description: 'Current household for the authenticated user, or null.',
    type: HouseholdSummaryDto
  })
  getCurrentHousehold (@CurrentUser() user: AuthenticatedUser): Promise<HouseholdSummaryDto | null> {
    return this.householdsService.getCurrentHousehold(user.id)
  }

  @Get('current/space')
  @ApiOkResponse({
    description: 'Current household space summary for the authenticated user.',
    type: HouseholdSpaceSummaryResponseDto
  })
  getCurrentHouseholdSpace (
    @CurrentUser() user: AuthenticatedUser
  ): Promise<HouseholdSpaceSummaryResponseDto> {
    return this.householdsService.getCurrentHouseholdSpace(user.id)
  }

  @Get('current/storage')
  @ApiOkResponse({
    description: 'Current household image storage usage and quota summary.',
    type: HouseholdStorageSummaryDto
  })
  getCurrentHouseholdStorage (
    @CurrentUser() user: AuthenticatedUser
  ): Promise<HouseholdStorageSummaryDto> {
    return this.householdsService.getCurrentHouseholdStorage(user.id)
  }

  @Get('current/activity')
  @ApiOkResponse({
    description: 'Recent current household activity for the authenticated user.',
    type: HouseholdActivityResponseDto
  })
  getCurrentHouseholdActivity (
    @CurrentUser() user: AuthenticatedUser
  ): Promise<HouseholdActivityResponseDto> {
    return this.householdsService.getCurrentHouseholdActivity(user.id)
  }

  @Delete('current/membership')
  @ApiOkResponse({ description: 'Leave the current household. Household owners must transfer ownership or dissolve the household first.' })
  leaveCurrentHousehold (@CurrentUser() user: AuthenticatedUser): Promise<{ left: true }> {
    return this.householdsService.leaveHousehold(user.id)
  }

  @Delete('current')
  @ApiOkResponse({ description: 'Dissolve the current household when it has only one owner.' })
  dissolveCurrentHousehold (@CurrentUser() user: AuthenticatedUser): Promise<{ dissolved: true }> {
    return this.householdsService.dissolveHousehold(user.id)
  }

  @Post('current/ownership/transfer')
  @ApiOkResponse({
    description: 'Transfer current household ownership to another member.',
    type: HouseholdSummaryDto
  })
  transferCurrentHouseholdOwnership (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TransferHouseholdOwnershipDto
  ): Promise<HouseholdSummaryDto> {
    return this.householdsService.transferOwnership(user.id, dto)
  }

  @Post('join')
  @ApiOkResponse({
    description: 'Joined a household by invite code.',
    type: HouseholdSummaryDto
  })
  joinHousehold (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: JoinHouseholdDto
  ): Promise<HouseholdSummaryDto> {
    return this.householdsService.joinHousehold(user.id, dto)
  }

  @Post('invite-code/refresh')
  @ApiOkResponse({
    description: 'Refresh the current household invite code. Owner only.',
    type: HouseholdSummaryDto
  })
  refreshInviteCode (@CurrentUser() user: AuthenticatedUser): Promise<HouseholdSummaryDto> {
    return this.householdsService.refreshInviteCode(user.id)
  }
}
