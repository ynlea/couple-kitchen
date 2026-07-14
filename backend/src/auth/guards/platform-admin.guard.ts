import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { PlatformRole } from '@prisma/client'
import { AuthenticatedAdminRequest } from '../types/authenticated-admin-request'

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  canActivate (context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedAdminRequest>()
    const admin = request.currentAdmin

    if (!admin || admin.platformRole !== PlatformRole.admin) {
      throw new ForbiddenException('需要平台管理员权限')
    }

    return true
  }
}
