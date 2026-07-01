import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from './decorators/current-user.decorator'
import { AuthSessionResponseDto, SessionSummaryDto } from './dto/auth-session-response.dto'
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
}
