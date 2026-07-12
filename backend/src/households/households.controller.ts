import { Body, Controller, Delete, Get, Post, Put, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { HouseholdSummaryDto } from '../auth/dto/auth-session-response.dto'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { CreateHouseholdDto } from './dto/create-household.dto'
import {
  HouseholdActivityResponseDto,
  HouseholdSpaceSummaryResponseDto
} from './dto/household-space-response.dto'
import { JoinHouseholdDto } from './dto/join-household.dto'
import {
  AdminCredentialResponseDto,
  SetAdminCredentialDto
} from './dto/set-admin-credential.dto'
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

  @Put('current/admin-credential')
  @ApiOkResponse({
    description: 'Set or reset the current household Web admin credential. Owner only.',
    type: AdminCredentialResponseDto
  })
  setAdminCredential (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetAdminCredentialDto
  ): Promise<AdminCredentialResponseDto> {
    return this.householdsService.setAdminCredential(user.id, dto.credential)
  }
}
