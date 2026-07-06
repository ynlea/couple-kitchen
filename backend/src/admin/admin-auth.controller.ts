import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import { AdminAuthService } from './admin-auth.service'
import {
  AdminCredentialUpdatedResponseDto,
  AdminLoginDto,
  AdminSessionResponseDto,
  ChangeAdminCredentialDto
} from './dto/admin-auth.dto'

@ApiTags('admin-auth')
@Controller('admin/auth')
export class AdminAuthController {
  constructor (private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @ApiOkResponse({
    description: 'Authenticated Web admin session for a household.',
    type: AdminSessionResponseDto
  })
  login (@Body() dto: AdminLoginDto): Promise<AdminSessionResponseDto> {
    return this.adminAuthService.login(dto)
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(WebAdminAuthGuard)
  @ApiOkResponse({
    description: 'Current Web admin household session.'
  })
  getSession (@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.adminAuthService.getSession(admin.householdId)
  }

  @Put('credential')
  @ApiBearerAuth()
  @UseGuards(WebAdminAuthGuard)
  @ApiOkResponse({
    description: 'Changed current household Web admin credential.',
    type: AdminCredentialUpdatedResponseDto
  })
  changeCredential (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: ChangeAdminCredentialDto
  ): Promise<AdminCredentialUpdatedResponseDto> {
    return this.adminAuthService.changeCredential(admin.householdId, dto)
  }
}
