import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from './decorators/current-user.decorator'
import { AuthSessionResponseDto, SessionSummaryDto } from './dto/auth-session-response.dto'
import { UpdateProfileDto } from './dto/update-profile.dto'
import { WechatLoginDto } from './dto/wechat-login.dto'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { AuthService } from './auth.service'
import { CurrentSessionService } from './current-session.service'
import { AuthenticatedUser } from './types/authenticated-user'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor (
    private readonly authService: AuthService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  @Post('wechat-login')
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
}
