import { Body, Controller, Get, Param, Post, Res, StreamableFile, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { MemoryExportSelectionDto } from './dto/memory-export.dto'
import { MemoryExportsService } from './memory-exports.service'

interface HeaderResponse {
  setHeader: (name: string, value: string) => void
}

@ApiTags('memory-exports') @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Controller('journal/memory-exports')
export class MemoryExportsController {
  constructor (private readonly service: MemoryExportsService) {}
  @Post('preview') preview (@CurrentUser() user: AuthenticatedUser, @Body() dto: MemoryExportSelectionDto) { return this.service.preview(user.id, dto) }
  @Post() create (@CurrentUser() user: AuthenticatedUser, @Body() dto: MemoryExportSelectionDto) { return this.service.create(user.id, dto) }
  @Get() list (@CurrentUser() user: AuthenticatedUser) { return this.service.list(user.id) }
  @Get(':id') get (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.service.get(user.id, id) }
  @Post(':id/retry') retry (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.service.retry(user.id, id) }
  @Get(':id/download') async download (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Res({ passthrough: true }) response: HeaderResponse) { const file = await this.service.download(user.id, id); response.setHeader('Content-Type', 'application/pdf'); response.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`); response.setHeader('Cache-Control', 'private, no-store'); return new StreamableFile(file.buffer) }
}
