import { Body, Controller, Get, Optional, Patch, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { authRouteThrottle } from '../common/throttling/throttling.constants'
import { PublicFeatureFlagsDto } from '../feature-flags/feature-flags.dto'
import { FeatureFlagsService } from '../feature-flags/feature-flags.service'
import { CurrentUser } from './decorators/current-user.decorator'
import { AuthSessionResponseDto, SessionSummaryDto } from './dto/auth-session-response.dto'
import {
  BindEmailResponseDto,
  ConfirmBindEmailDto,
  EmailCodeSentResponseDto,
  RegisterEmailDto,
  ResetPasswordDto,
  SendEmailCodeDto
} from './dto/email-account.dto'
import { UpdateProfileDto } from './dto/update-profile.dto'
import { WechatLoginDto } from './dto/wechat-login.dto'
import { EmailAccountService } from './email-account.service'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { AuthService } from './auth.service'
import { CurrentSessionService } from './current-session.service'
import { AuthenticatedUser } from './types/authenticated-user'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor (
    private readonly authService: AuthService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly emailAccountService: EmailAccountService,
    @Optional() private readonly featureFlagsService?: FeatureFlagsService
  ) {}

  @Get('public-config')
  @ApiOkResponse({
    description: 'Public client feature flags for guest and login views.',
    type: PublicFeatureFlagsDto
  })
  async getPublicConfig (): Promise<PublicFeatureFlagsDto> {
    const sharingEnabled = this.featureFlagsService
      ? await this.featureFlagsService.isSharingEnabled()
      : false
    return { sharingEnabled }
  }

  @Post('wechat-login')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Login with a WeChat mini-program code or local mock openid.',
    type: AuthSessionResponseDto
  })
  login (@Body() dto: WechatLoginDto): Promise<AuthSessionResponseDto> {
    return this.authService.login(dto)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Current authenticated user and household summary.',
    type: SessionSummaryDto
  })
  getMe (@CurrentUser() user: AuthenticatedUser): Promise<SessionSummaryDto> {
    return this.currentSessionService.getSessionForUserId(user.id)
  }

  @Patch('me/profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Update the current user nickname and/or avatar URL.',
    type: SessionSummaryDto
  })
  updateProfile (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto
  ): Promise<SessionSummaryDto> {
    return this.authService.updateProfile(user.id, dto)
  }

  @Post('email/bind/send-code')
  @Throttle(authRouteThrottle())
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Send a bind-email verification code to the target address.',
    type: EmailCodeSentResponseDto
  })
  sendBindEmailCode (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendEmailCodeDto
  ): Promise<EmailCodeSentResponseDto> {
    return this.emailAccountService.sendBindEmailCode(user.id, dto.email)
  }

  @Post('email/bind/confirm')
  @Throttle(authRouteThrottle())
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Confirm bind-email code and set password.',
    type: BindEmailResponseDto
  })
  confirmBindEmail (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ConfirmBindEmailDto
  ): Promise<BindEmailResponseDto> {
    return this.emailAccountService.confirmBindEmail(user.id, dto.email, dto.code, dto.password)
  }

  @Post('email/reset-password/send-code')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Send a reset-password verification code.',
    type: EmailCodeSentResponseDto
  })
  sendResetPasswordCode (@Body() dto: SendEmailCodeDto): Promise<EmailCodeSentResponseDto> {
    return this.emailAccountService.sendResetPasswordCode(dto.email)
  }

  @Post('email/reset-password/confirm')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Confirm reset-password code and update password.'
  })
  resetPassword (@Body() dto: ResetPasswordDto): Promise<{ updated: true }> {
    return this.emailAccountService.resetPassword(dto.email, dto.code, dto.password)
  }

  @Post('email/register/send-code')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Send a register verification code.',
    type: EmailCodeSentResponseDto
  })
  sendRegisterCode (@Body() dto: SendEmailCodeDto): Promise<EmailCodeSentResponseDto> {
    return this.emailAccountService.sendRegisterCode(dto.email)
  }

  @Post('email/register/confirm')
  @Throttle(authRouteThrottle())
  @ApiOkResponse({
    description: 'Confirm register code and create an email-backed account.'
  })
  registerWithEmail (@Body() dto: RegisterEmailDto): Promise<{ userId: string }> {
    return this.emailAccountService.registerWithEmail(dto.email, dto.code, dto.password)
  }
}
