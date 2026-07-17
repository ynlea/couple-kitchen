import { Module } from '@nestjs/common'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CurrentSessionService } from './current-session.service'
import { EmailAccountService } from './email-account.service'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { JwtTokenService } from './jwt-token.service'
import { PasswordService } from './password.service'
import { PlatformAdminGuard } from './guards/platform-admin.guard'
import { SesMailService } from './ses-mail.service'
import { WechatAuthClientService } from './wechat-auth-client.service'
import { WebAdminAuthGuard } from './guards/web-admin-auth.guard'

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    CurrentSessionService,
    EmailAccountService,
    JwtAuthGuard,
    WebAdminAuthGuard,
    PlatformAdminGuard,
    JwtTokenService,
    PasswordService,
    SesMailService,
    WechatAuthClientService,
  ],
  exports: [
    AuthService,
    CurrentSessionService,
    EmailAccountService,
    JwtAuthGuard,
    WebAdminAuthGuard,
    PlatformAdminGuard,
    JwtTokenService,
    PasswordService,
    SesMailService,
  ],
})
export class AuthModule {}
