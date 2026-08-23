import {
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiTags,
} from '@nestjs/swagger'
import { FileInterceptor } from '@nestjs/platform-express'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import { UploadedObjectResponseDto } from '../uploads/dto/uploaded-object-response.dto'
import { MAX_UPLOAD_SIZE_BYTES } from '../uploads/upload-limits'
import { UploadedReviewPhoto, UploadsService } from '../uploads/uploads.service'

@ApiTags('admin-uploads')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/uploads')
export class AdminUploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('dish-image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_UPLOAD_SIZE_BYTES,
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({
    description: 'Uploaded a dish image for the current household.',
    type: UploadedObjectResponseDto,
  })
  uploadDishImage(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @UploadedFile() file: UploadedReviewPhoto | undefined,
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadDishImageForAdmin(admin.householdId, file)
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_UPLOAD_SIZE_BYTES,
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({
    description: 'Uploaded a profile avatar for the current web user.',
    type: UploadedObjectResponseDto,
  })
  uploadAvatar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @UploadedFile() file: UploadedReviewPhoto | undefined,
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadAvatar(admin.id, file)
  }
}
