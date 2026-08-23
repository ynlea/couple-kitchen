import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags
} from '@nestjs/swagger'
import { FileInterceptor } from '@nestjs/platform-express'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { UploadedObjectResponseDto } from './dto/uploaded-object-response.dto'
import { MAX_UPLOAD_SIZE_BYTES } from './upload-limits'
import { UploadedReviewPhoto, UploadsService } from './uploads.service'

interface PublicObjectRequest {
  originalUrl?: string
  url: string
}

interface PublicObjectResponse {
  set (headers: Record<string, string>): void
  set (name: string, value: string): void
}

@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor (private readonly uploadsService: UploadsService) {}

  @Get('public/*')
  @ApiOkResponse({
    description: 'Publicly readable uploaded object stream.'
  })
  async getPublicObject (
    @Req() request: PublicObjectRequest,
    @Res({ passthrough: true }) response: PublicObjectResponse
  ): Promise<StreamableFile> {
    const object = await this.uploadsService.getPublicObjectStream(
      this.getPublicObjectKeyFromRequest(request)
    )

    response.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': object.contentType
    })

    if (typeof object.size === 'number') {
      response.set('Content-Length', String(object.size))
    }

    return new StreamableFile(object.stream)
  }

  @Post('dish-review-photo')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES
    }
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary'
        }
      },
      required: ['file']
    }
  })
  @ApiCreatedResponse({
    description: 'Uploaded a dish review photo for the current household.',
    type: UploadedObjectResponseDto
  })
  uploadDishReviewPhoto (
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadDishReviewPhoto(user.id, file)
  }

  @Post('journal-supplements')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: MAX_UPLOAD_SIZE_BYTES }
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' }
      }
    }
  })
  @ApiCreatedResponse({
    description: 'Uploaded a journal event supplement image.',
    type: UploadedObjectResponseDto
  })
  uploadJournalSupplementPhoto (
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadJournalSupplementPhoto(user.id, file)
  }

  @Post('medicine-image')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES
    }
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary'
        }
      },
      required: ['file']
    }
  })
  @ApiCreatedResponse({
    description: 'Uploaded a medicine image for the current household.',
    type: UploadedObjectResponseDto
  })
  uploadMedicineImage (
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadMedicineImage(user.id, file)
  }

  @Post('avatar')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES
    }
  }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary'
        }
      },
      required: ['file']
    }
  })
  @ApiCreatedResponse({
    description: 'Uploaded a profile avatar for the current user.',
    type: UploadedObjectResponseDto
  })
  uploadAvatar (
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedReviewPhoto | undefined
  ): Promise<UploadedObjectResponseDto> {
    return this.uploadsService.uploadAvatar(user.id, file)
  }

  private getPublicObjectKeyFromRequest (request: PublicObjectRequest) {
    const path = (request.originalUrl || request.url).split('?')[0]
    const marker = '/uploads/public/'
    const markerIndex = path.indexOf(marker)
    const encodedKey = markerIndex >= 0 ? path.slice(markerIndex + marker.length) : ''

    if (!encodedKey) {
      throw new BadRequestException('Uploaded object key is required.')
    }

    try {
      return encodedKey.split('/').map((part: string) => decodeURIComponent(part)).join('/')
    } catch {
      throw new BadRequestException('Uploaded object key is invalid.')
    }
  }
}
