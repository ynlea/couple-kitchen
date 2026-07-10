import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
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

  @Post('keys/:keyId/rotate')
  @ApiOkResponse({
    description: 'Rotated an Open Platform API key. Plaintext key is returned once.',
    type: OpenApiKeyCreatedResponseDto
  })
  rotateKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('keyId') keyId: string
  ): Promise<OpenApiKeyCreatedResponseDto> {
    return this.openPlatformKeyService.rotateKey(admin.householdId, keyId)
  }

  @Post('keys/:keyId/revoke')
  @ApiOkResponse({
    description: 'Revoked an Open Platform API key.',
    type: OpenApiKeyResponseDto
  })
  revokeKey (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('keyId') keyId: string
  ): Promise<OpenApiKeyResponseDto> {
    return this.openPlatformKeyService.revokeKey(admin.householdId, keyId)
  }
}

