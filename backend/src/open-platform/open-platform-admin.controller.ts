import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import {
  CreateOpenApiKeyDto,
  OpenApiKeyCreatedResponseDto,
  OpenApiKeyResponseDto,
  UpdateOpenApiKeyDto
} from './dto/open-api-key.dto'
import { OpenPlatformKeyService } from './open-platform-key.service'

@ApiTags('admin-open-platform')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/open-platform')
export class OpenPlatformAdminController {
  constructor (private readonly openPlatformKeyService: OpenPlatformKeyService) {}

  @Get('keys')
  @ApiOkResponse({
    description: 'Open Platform API keys owned by the current Web user.',
    type: [OpenApiKeyResponseDto]
  })
  listKeys (@CurrentAdmin() admin: AuthenticatedAdmin): Promise<OpenApiKeyResponseDto[]> {
    return this.openPlatformKeyService.listKeys(admin.householdId, admin.id)
  }

  @Post('keys')
  @ApiCreatedResponse({
    description: 'Created an Open Platform API key owned by the current Web user.',
    type: OpenApiKeyCreatedResponseDto
  })
  createKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateOpenApiKeyDto
  ): Promise<OpenApiKeyCreatedResponseDto> {
    return this.openPlatformKeyService.createKey(admin.householdId, admin.id, dto)
  }

  @Patch('keys/:keyId')
  @ApiOkResponse({
    description: 'Updated name and/or scopes of an existing Open Platform API key without rotating its secret.',
    type: OpenApiKeyResponseDto
  })
  updateKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('keyId') keyId: string,
    @Body() dto: UpdateOpenApiKeyDto
  ): Promise<OpenApiKeyResponseDto> {
    return this.openPlatformKeyService.updateKey(admin.householdId, admin.id, keyId, dto)
  }

  @Delete('keys/:keyId')
  @ApiNoContentResponse({ description: 'Deleted an Open Platform API key while retaining audit logs.' })
  async deleteKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('keyId') keyId: string
  ): Promise<void> {
    await this.openPlatformKeyService.deleteKey(admin.householdId, admin.id, keyId)
  }
}
