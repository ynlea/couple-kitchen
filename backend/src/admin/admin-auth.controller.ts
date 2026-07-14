import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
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

@ApiTags('admin-auth')
@Controller('admin/auth')
export class AdminAuthController {
  constructor (private readonly adminAuthService: AdminAuthService) {}

  @Post('email-login')
  @ApiOkResponse({
    description: 'Authenticated Web user session via email and password.',
    type: AdminSessionResponseDto
  })
  loginWithEmail (@Body() dto: AdminEmailLoginDto): Promise<AdminSessionResponseDto> {
    return this.adminAuthService.loginWithEmail(dto)
  }

  @Post('mock-login')
  @ApiOkResponse({
    description: 'Authenticated Web user session via local mock openid.',
    type: AdminSessionResponseDto
  })
  mockLogin (@Body() dto: AdminMockLoginDto): Promise<AdminSessionResponseDto> {
    return this.adminAuthService.mockLogin(dto)
  }

  @Post('login-ticket')
  @ApiOkResponse({
    description: 'Create a short-lived Web login ticket for mini-program confirmation.',
    type: CreateLoginTicketResponseDto
  })
  createLoginTicket (): Promise<CreateLoginTicketResponseDto> {
    return this.adminAuthService.createLoginTicket()
  }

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
  constructor (private readonly adminAuthService: AdminAuthService) {}

  @Get('overview')
  @ApiOkResponse({
    description: 'Platform-wide read-only overview metrics.',
    type: PlatformOverviewResponseDto
  })
  getOverview (): Promise<PlatformOverviewResponseDto> {
    return this.adminAuthService.getPlatformOverview()
  }
}
