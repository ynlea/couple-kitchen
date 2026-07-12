import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { CoupleNotesService } from './couple-notes.service'
import { CoupleNoteQueryDto, CreateCoupleNoteDto, UpdateCoupleNoteDto } from './dto/couple-note.dto'

@ApiTags('couple-notes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('journal/notes')
export class CoupleNotesController {
  constructor (private readonly service: CoupleNotesService) {}
  @Get() list (@CurrentUser() user: AuthenticatedUser, @Query() query: CoupleNoteQueryDto) { return this.service.list(user.id, query) }
  @Get(':id') get (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.service.get(user.id, id) }
  @Post() create (@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCoupleNoteDto) { return this.service.create(user.id, dto) }
  @Patch(':id') update (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCoupleNoteDto) { return this.service.update(user.id, id, dto) }
  @Delete(':id') async remove (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { await this.service.remove(user.id, id); return { deleted: true } }
}
