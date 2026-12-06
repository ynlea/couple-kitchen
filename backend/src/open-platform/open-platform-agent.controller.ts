import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags
} from '@nestjs/swagger'
import { OpenApiThrottlerGuard } from '../common/throttling/open-api-throttler.guard'
import { DailyBriefingResponseDto, DateQueryDto } from '../health-cycle/dto/health-cycle.dto'
import { UploadedObjectResponseDto } from '../uploads/dto/uploaded-object-response.dto'
import { MAX_UPLOAD_SIZE_BYTES } from '../uploads/upload-limits'
import {
  OpenPlatformImagePurpose,
  UploadedReviewPhoto,
  UploadsService
} from '../uploads/uploads.service'
import { CurrentOpenClient } from './decorators/current-open-client.decorator'
import { OpenApiKeyGuard } from './guards/open-api-key.guard'
import { OpenPlatformKeyService } from './open-platform-key.service'
import { OpenPlatformQueryService } from './open-platform-query.service'
import { AuthenticatedOpenClient } from './types/authenticated-open-client'
import { NotificationsService } from '../notifications/notifications.service'
import { NotificationPreferencesService } from '../notifications/notification-preferences.service'
import { WorkTaskCompletionDto } from './dto/work-task-completion.dto'

@ApiTags('open-platform-agent')
@ApiBearerAuth()
@UseGuards(OpenApiKeyGuard, OpenApiThrottlerGuard)
@Controller('open/agent')
export class OpenPlatformAgentController {
  constructor (
    private readonly openPlatformKeyService: OpenPlatformKeyService,
    private readonly openPlatformQueryService: OpenPlatformQueryService,
    private readonly notifications: NotificationsService,
    private readonly preferences: NotificationPreferencesService,
    private readonly uploadsService: UploadsService
  ) {}

  @Get('health-cycle/daily-briefing')
  @ApiOkResponse({
    description: 'Health-cycle daily briefing for the Open Platform key household.',
    type: DailyBriefingResponseDto
  })
  async getHealthCycleDailyBriefing (
    @CurrentOpenClient() client: AuthenticatedOpenClient,
    @Query() query: DateQueryDto
  ): Promise<DailyBriefingResponseDto> {
    const startedAt = Date.now()
    this.openPlatformKeyService.assertScope(client, 'health-cycle:read')
    const result = await this.openPlatformQueryService.getHealthCycleDailyBriefing(
      client.householdId,
      query.date
    )
    await this.openPlatformKeyService.recordCall({
      keyId: client.keyId,
      keyPrefix: client.keyPrefix,
      ownerUserId: client.ownerUserId,
      householdId: client.householdId,
      method: 'GET',
      path: '/api/v1/open/agent/health-cycle/daily-briefing',
      statusCode: 200,
      durationMs: Date.now() - startedAt
    })
    return result
  }

  @Post('work-task-completions')
  @ApiOkResponse({ description: 'Queued or skipped a work-task completion notification for the key owner.' })
  async completeWorkTask (@CurrentOpenClient() client: AuthenticatedOpenClient, @Body() dto: WorkTaskCompletionDto) {
    const startedAt = Date.now()
    this.openPlatformKeyService.assertScope(client, 'work-task:notify')
    const preference = await this.preferences.getRuntimeSettings(client.ownerUserId)
    const status = await this.notifications.publishWorkTaskCompletion({
      householdId: client.householdId,
      userId: client.ownerUserId,
      taskId: dto.taskId.trim(),
      taskName: dto.taskName.trim(),
      startedAt: dto.startedAt,
      finishedAt: dto.finishedAt,
      tip: dto.tip.trim(),
      enabled: preference.workTaskEnabled
    })
    await this.openPlatformKeyService.recordCall({
      keyId: client.keyId,
      keyPrefix: client.keyPrefix,
      ownerUserId: client.ownerUserId,
      householdId: client.householdId,
      method: 'POST',
      path: '/api/v1/open/agent/work-task-completions',
      statusCode: 200,
      durationMs: Date.now() - startedAt
    })
    return { status }
  }

  @Post('uploads/image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_UPLOAD_SIZE_BYTES
      }
    })
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary'
        },
        purpose: {
          type: 'string',
          enum: ['dish', 'recipe_step'],
          default: 'dish'
        }
      },
      required: ['file']
    }
  })
  @ApiCreatedResponse({
    description: 'Uploaded a dish or recipe step image for the Open Platform key household.',
    type: UploadedObjectResponseDto
  })
  async uploadImage (
    @CurrentOpenClient() client: AuthenticatedOpenClient,
    @UploadedFile() file: UploadedReviewPhoto | undefined,
    @Query('purpose') queryPurpose?: string,
    @Body('purpose') bodyPurpose?: string
  ): Promise<UploadedObjectResponseDto> {
    const startedAt = Date.now()
    const purpose = this.resolveImagePurpose(queryPurpose ?? bodyPurpose)
    this.openPlatformKeyService.assertScope(
      client,
      purpose === 'dish' ? 'menu:write' : 'recipe:write'
    )

    const uploaded = await this.uploadsService.uploadHouseholdImage({
      householdId: client.householdId,
      ownerUserId: client.ownerUserId,
      purpose,
      file
    })

    await this.openPlatformKeyService.recordCall({
      keyId: client.keyId,
      keyPrefix: client.keyPrefix,
      ownerUserId: client.ownerUserId,
      householdId: client.householdId,
      method: 'POST',
      path: '/api/v1/open/agent/uploads/image',
      statusCode: 201,
      durationMs: Date.now() - startedAt
    })

    return uploaded
  }

  private resolveImagePurpose (raw?: string): OpenPlatformImagePurpose {
    const trimmed = typeof raw === 'string' ? raw.trim() : ''
    if (!trimmed || trimmed === 'dish') {
      return 'dish'
    }
    if (trimmed === 'recipe_step') {
      return 'recipe_step'
    }
    throw new BadRequestException('purpose 仅支持 dish 或 recipe_step')
  }
}
