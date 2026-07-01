import { Module } from '@nestjs/common'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CurrentSessionService } from './current-session.service'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { JwtTokenService } from './jwt-token.service'
import { WechatAuthClientService } from './wechat-auth-client.service'

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    CurrentSessionService,
    JwtAuthGuard,
    JwtTokenService,
    WechatAuthClientService
  ],
  exports: [
    CurrentSessionService,
    JwtAuthGuard,
    JwtTokenService
  ]
})
export class AuthModule {}
