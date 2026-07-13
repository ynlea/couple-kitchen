import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import {
  CreateOpenApiKeyDto,
  OpenApiKeyCreatedResponseDto,
  OpenApiKeyResponseDto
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
    description: 'Open Platform API keys for the current Web admin household.',
    type: [OpenApiKeyResponseDto]
  })
  listKeys (@CurrentAdmin() admin: AuthenticatedAdmin): Promise<OpenApiKeyResponseDto[]> {
    return this.openPlatformKeyService.listKeys(admin.householdId)
  }

  @Get('members')
  @ApiOkResponse({ description: 'Current household members available as Open Platform key owners.' })
  listMembers (@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.openPlatformKeyService.listMembers(admin.householdId)
  }

  @Post('keys')
  @ApiCreatedResponse({
    description: 'Created an Open Platform API key. Plaintext key is returned once.',
    type: OpenApiKeyCreatedResponseDto
  })
  createKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateOpenApiKeyDto
  ): Promise<OpenApiKeyCreatedResponseDto> {
    return this.openPlatformKeyService.createKey(admin.householdId, dto)
  }

  @Delete('keys/:keyId')
  @ApiNoContentResponse({ description: 'Deleted an Open Platform API key while retaining audit logs.' })
  async deleteKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('keyId') keyId: string
  ): Promise<void> {
    await this.openPlatformKeyService.deleteKey(admin.householdId, keyId)
  }
}
