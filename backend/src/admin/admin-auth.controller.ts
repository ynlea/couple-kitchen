import { Body, Controller, Get, Headers, Optional, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { authRouteThrottle } from '../common/throttling/throttling.constants'
import {
  PlatformFeatureFlagsResponseDto,
  UpdatePlatformFeatureFlagsDto
} from '../feature-flags/feature-flags.dto'
import { FeatureFlagsService } from '../feature-flags/feature-flags.service'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { PlatformAdminGuard } from '../auth/guards/platform-admin.guard'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { AdminAuthService } from './admin-auth.service'
import {
  AdminEmailLoginDto,
  AdminMockLoginDto,
  AdminSessionMeResponseDto,
  AdminSessionResponseDto,
  ConfirmLoginTicketResponseDto,
  CreateLoginTicketResponseDto,
  LoginTicketStatusResponseDto,
  PlatformOverviewResponseDto
} from './dto/admin-auth.dto'
import {
  PlatformHouseholdDetailDto,
  PlatformHouseholdsListResponseDto,
  PlatformHouseholdsQueryDto,
  UpdatePlatformHouseholdStorageQuotaDto,
  UpdatePlatformHouseholdStorageQuotaResponseDto
} from './dto/platform-households.dto'
import {
  PlatformAuditListResponseDto,
  PlatformAuditQueryDto
} from './dto/platform-audit.dto'
import {
  ForceUnbindEmailResponseDto,
  PlatformUsersListResponseDto,
  PlatformUsersQueryDto,
  SetPlatformRoleDto,
  SetPlatformRoleResponseDto,
  SetPlatformWebLoginDto,
  SetPlatformWebLoginResponseDto,
  TriggerPasswordResetResponseDto,
  UnbindEmailDto
} from './dto/platform-users.dto'
import { PlatformAuditService } from './platform-audit.service'
import { PlatformHouseholdsService } from './platform-households.service'
import { PlatformUsersService } from './platform-users.service'

@ApiTags('admin-auth')
@Controller('admin/auth')
export class AdminAuthController {
  constructor (private readonly adminAuthService: AdminAuthService) {}

  @Post('email-login')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Authenticated Web user session via email and password.',
    type: AdminSessionResponseDto
  })
  loginWithEmail (@Body() dto: AdminEmailLoginDto): Promise<AdminSessionResponseDto> {
    return this.adminAuthService.loginWithEmail(dto)
  }

  @Post('mock-login')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Authenticated Web user session via local mock openid.',
    type: AdminSessionResponseDto
  })
  mockLogin (@Body() dto: AdminMockLoginDto): Promise<AdminSessionResponseDto> {
    return this.adminAuthService.mockLogin(dto)
  }

  @Post('login-ticket')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Create a short-lived Web login ticket for mini-program confirmation.',
    type: CreateLoginTicketResponseDto
  })
  createLoginTicket (): Promise<CreateLoginTicketResponseDto> {
    return this.adminAuthService.createLoginTicket()
  }

  // Polling stays on the default bucket only so QR login is not blocked by the strict auth limit.
  @Get('login-ticket/:ticketId')
  @ApiOkResponse({
    description: 'Poll login ticket status. Confirmed tickets return a one-time access token.',
    type: LoginTicketStatusResponseDto
  })
  getLoginTicketStatus (@Param('ticketId') ticketId: string): Promise<LoginTicketStatusResponseDto> {
    return this.adminAuthService.getLoginTicketStatus(ticketId)
  }

  @Post('login-ticket/:ticketId/confirm')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({
    description: 'Confirm a Web login ticket from the mini-program session.',
    type: ConfirmLoginTicketResponseDto
  })
  confirmLoginTicket (
    @Param('ticketId') ticketId: string,
    @CurrentUser() user: AuthenticatedUser
  ): Promise<ConfirmLoginTicketResponseDto> {
    return this.adminAuthService.confirmLoginTicket(ticketId, user.id)
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(WebAdminAuthGuard)
  @ApiOkResponse({
    description: 'Current Web user session with household and platform role.',
    type: AdminSessionMeResponseDto
  })
  getSession (@CurrentAdmin() admin: AuthenticatedAdmin): Promise<AdminSessionMeResponseDto> {
    return this.adminAuthService.getSession(admin.id)
  }
}

@ApiTags('admin-platform')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard, PlatformAdminGuard)
@Controller('admin/platform')
export class AdminPlatformController {
  constructor (
    private readonly adminAuthService: AdminAuthService,
    private readonly platformUsersService: PlatformUsersService,
    private readonly platformHouseholdsService: PlatformHouseholdsService,
    private readonly platformAuditService: PlatformAuditService,
    @Optional() private readonly featureFlagsService?: FeatureFlagsService
  ) {}

  @Get('feature-flags')
  @ApiOkResponse({
    description: 'Get platform sharing and household invite feature flags.',
    type: PlatformFeatureFlagsResponseDto
  })
  async getFeatureFlags (): Promise<PlatformFeatureFlagsResponseDto> {
    if (!this.featureFlagsService) {
      return { sharingEnabled: false, updatedAt: null }
    }
    return this.featureFlagsService.getPlatformFlags()
  }

  @Patch('feature-flags')
  @ApiOkResponse({
    description: 'Toggle platform sharing and household invite feature flags.',
    type: PlatformFeatureFlagsResponseDto
  })
  async updateFeatureFlags (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: UpdatePlatformFeatureFlagsDto,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<PlatformFeatureFlagsResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    if (!this.featureFlagsService) {
      return { sharingEnabled: dto.sharingEnabled, updatedAt: null }
    }
    return this.featureFlagsService.setSharingEnabled(
      admin.id,
      dto.sharingEnabled,
      { ip, userAgent }
    )
  }

  @Get('overview')
  @ApiOkResponse({
    description: 'Platform-wide read-only overview metrics.',
    type: PlatformOverviewResponseDto
  })
  getOverview (): Promise<PlatformOverviewResponseDto> {
    return this.adminAuthService.getPlatformOverview()
  }

  @Get('users')
  @ApiOkResponse({
    description: 'List users for platform role management.',
    type: PlatformUsersListResponseDto
  })
  listUsers (@Query() query: PlatformUsersQueryDto): Promise<PlatformUsersListResponseDto> {
    return this.platformUsersService.listUsers(query)
  }

  @Post('users/:userId/platform-role')
  @ApiOkResponse({
    description: 'Grant or revoke DB platform admin role.',
    type: SetPlatformRoleResponseDto
  })
  setPlatformRole (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('userId') userId: string,
    @Body() dto: SetPlatformRoleDto,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<SetPlatformRoleResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    return this.platformUsersService.setPlatformRole(admin.id, userId, dto.role, {
      ip,
      userAgent
    })
  }

  @Post('users/:userId/web-login')
  @ApiOkResponse({
    description: 'Disable or enable Web login for a user.',
    type: SetPlatformWebLoginResponseDto
  })
  setWebLogin (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('userId') userId: string,
    @Body() dto: SetPlatformWebLoginDto,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<SetPlatformWebLoginResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    return this.platformUsersService.setWebLogin(admin.id, userId, dto.disabled, {
      ip,
      userAgent
    })
  }

  @Post('users/:userId/password-reset')
  @ApiOkResponse({
    description: 'Trigger a password-reset email for the target user. Never returns codes.',
    type: TriggerPasswordResetResponseDto
  })
  triggerPasswordReset (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('userId') userId: string,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<TriggerPasswordResetResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    return this.platformUsersService.triggerPasswordReset(admin.id, userId, {
      ip,
      userAgent
    })
  }

  @Post('users/:userId/unbind-email')
  @ApiOkResponse({
    description: 'Force unbind email and clear password after confirmEmail matches.',
    type: ForceUnbindEmailResponseDto
  })
  forceUnbindEmail (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('userId') userId: string,
    @Body() dto: UnbindEmailDto,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<ForceUnbindEmailResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    return this.platformUsersService.forceUnbindEmail(
      admin.id,
      userId,
      dto.confirmEmail,
      { ip, userAgent }
    )
  }

  @Get('households')
  @ApiOkResponse({
    description: 'List households for platform read-only triage.',
    type: PlatformHouseholdsListResponseDto
  })
  listHouseholds (
    @Query() query: PlatformHouseholdsQueryDto
  ): Promise<PlatformHouseholdsListResponseDto> {
    return this.platformHouseholdsService.listHouseholds(query)
  }

  @Get('households/:householdId')
  @ApiOkResponse({
    description: 'Household detail with members for platform read-only triage.',
    type: PlatformHouseholdDetailDto
  })
  getHousehold (
    @Param('householdId') householdId: string
  ): Promise<PlatformHouseholdDetailDto> {
    return this.platformHouseholdsService.getHousehold(householdId)
  }

  @Patch('households/:householdId/storage-quota')
  @ApiOkResponse({
    description: 'Adjust a household storage quota limit in MB (or reset to default 800 MB).',
    type: UpdatePlatformHouseholdStorageQuotaResponseDto
  })
  updateHouseholdStorageQuota (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('householdId') householdId: string,
    @Body() dto: UpdatePlatformHouseholdStorageQuotaDto,
    @Headers('x-forwarded-for') forwardedFor?: string,
    @Headers('user-agent') userAgent?: string
  ): Promise<UpdatePlatformHouseholdStorageQuotaResponseDto> {
    const ip = typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : undefined

    return this.platformHouseholdsService.updateHouseholdStorageQuota(
      admin.id,
      householdId,
      dto,
      { ip, userAgent }
    )
  }

  @Get('audit-logs')
  @ApiOkResponse({
    description: 'Read-only platform admin audit logs with filters and pagination.',
    type: PlatformAuditListResponseDto
  })
  listAuditLogs (
    @Query() query: PlatformAuditQueryDto
  ): Promise<PlatformAuditListResponseDto> {
    return this.platformAuditService.listLogs(query)
  }
}
