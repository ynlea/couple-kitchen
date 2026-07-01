import {
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiTags
} from '@nestjs/swagger'
import { FileInterceptor } from '@nestjs/platform-express'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { UploadedObjectResponseDto } from './dto/uploaded-object-response.dto'
import { UploadedReviewPhoto, UploadsService } from './uploads.service'

@ApiTags('uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor (private readonly uploadsService: UploadsService) {}

  @Post('dish-review-photo')
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: 5 * 1024 * 1024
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
}
