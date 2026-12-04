import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  ImportSkyWingsResponseDto,
  ImportSkyWingsStateDto,
  SaveSkyWingsStateDto,
  SkyWingsStateResponseDto
} from './dto/sky-wings.dto'
import { ToolboxSkyWingsService } from './toolbox-sky-wings.service'

@ApiTags('toolbox')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('toolbox/sky-wings')
export class ToolboxSkyWingsController {
  constructor (private readonly skyWingsService: ToolboxSkyWingsService) {}

  @Get()
  @ApiOkResponse({
    description: 'Shared Sky wings tracker state for the current household.',
    type: SkyWingsStateResponseDto
  })
  getState (@CurrentUser() user: AuthenticatedUser): Promise<SkyWingsStateResponseDto> {
    return this.skyWingsService.getState(user.id)
  }

  @Put()
  @ApiOkResponse({
    description: 'Saved shared Sky wings tracker state for the current household.',
    type: SkyWingsStateResponseDto
  })
  saveState (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveSkyWingsStateDto
  ): Promise<SkyWingsStateResponseDto> {
    return this.skyWingsService.saveState(user.id, dto)
  }

  @Post('import')
  @ApiOkResponse({
    description: 'Imported local Sky wings data into the current household space.',
    type: ImportSkyWingsResponseDto
  })
  importLocalState (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ImportSkyWingsStateDto
  ): Promise<ImportSkyWingsResponseDto> {
    return this.skyWingsService.importLocalState(user.id, dto)
  }
}
