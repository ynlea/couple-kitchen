import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { AuthService } from '../auth/auth.service'
import { authRouteThrottle } from '../common/throttling/throttling.constants'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import {
  BindEmailResponseDto,
  ConfirmBindEmailDto,
  EmailCodeSentResponseDto,
  SendEmailCodeDto,
} from '../auth/dto/email-account.dto'
import { SessionSummaryDto } from '../auth/dto/auth-session-response.dto'
import { UpdateProfileDto } from '../auth/dto/update-profile.dto'
import { EmailAccountService } from '../auth/email-account.service'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import { NotificationPreferencesResponseDto } from '../notifications/dto/notification-preference.dto'
import { NotificationPreferencesService } from '../notifications/notification-preferences.service'
import { AdminResetPasswordDto } from './dto/admin-settings.dto'

@ApiTags('admin-settings')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(
    private readonly authService: AuthService,
    private readonly emailAccountService: EmailAccountService,
    private readonly notificationPreferences: NotificationPreferencesService,
  ) {}

  @Patch('profile')
  @ApiOkResponse({ type: SessionSummaryDto })
  updateProfile(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: UpdateProfileDto,
  ): Promise<SessionSummaryDto> {
    return this.authService.updateProfile(admin.id, dto)
  }

  @Post('email/bind/send-code')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({ type: EmailCodeSentResponseDto })
  sendBindEmailCode(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: SendEmailCodeDto,
  ): Promise<EmailCodeSentResponseDto> {
    return this.emailAccountService.sendBindEmailCode(admin.id, dto.email)
  }

  @Post('email/bind/confirm')
  @ApiOkResponse({ type: BindEmailResponseDto })
  confirmBindEmail(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: ConfirmBindEmailDto,
  ): Promise<BindEmailResponseDto> {
    return this.emailAccountService.confirmBindEmail(
      admin.id,
      dto.email,
      dto.code,
      dto.password,
    )
  }

  @Post('password/send-code')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({ type: EmailCodeSentResponseDto })
  sendPasswordCode(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<EmailCodeSentResponseDto> {
    if (!admin.email) {
      throw new BadRequestException('当前账号尚未绑定邮箱')
    }
    return this.emailAccountService.sendResetPasswordCode(admin.email)
  }

  @Post('password/confirm')
  resetPassword(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: AdminResetPasswordDto,
  ): Promise<{ updated: true }> {
    if (!admin.email) {
      throw new BadRequestException('当前账号尚未绑定邮箱')
    }
    return this.emailAccountService.resetPassword(
      admin.email,
      dto.code,
      dto.password,
    )
  }

  @Get('notification-preferences')
  @ApiOkResponse({ type: NotificationPreferencesResponseDto })
  getNotificationPreferences(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<NotificationPreferencesResponseDto> {
    return this.notificationPreferences.getPreferences(admin.id)
  }
}
