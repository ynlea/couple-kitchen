import { Module } from '@nestjs/common'
import { AdminCredentialService } from './admin-credential.service'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CurrentSessionService } from './current-session.service'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { JwtTokenService } from './jwt-token.service'
import { WechatAuthClientService } from './wechat-auth-client.service'
import { WebAdminAuthGuard } from './guards/web-admin-auth.guard'

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AdminCredentialService,
    CurrentSessionService,
    JwtAuthGuard,
    WebAdminAuthGuard,
    JwtTokenService,
    WechatAuthClientService
  ],
  exports: [
    AdminCredentialService,
    CurrentSessionService,
    JwtAuthGuard,
    WebAdminAuthGuard,
    JwtTokenService
  ]
})
export class AuthModule {}
