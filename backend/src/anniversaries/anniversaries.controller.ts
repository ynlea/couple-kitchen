import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { AnniversariesService } from './anniversaries.service'
import { CreateAnniversaryDto, UpdateAnniversaryDto } from './dto/anniversary.dto'

@ApiTags('anniversaries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('journal/anniversaries')
export class AnniversariesController {
  constructor (private readonly service: AnniversariesService) {}
  @Get() list (@CurrentUser() user: AuthenticatedUser) { return this.service.list(user.id) }
  @Post() create (@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAnniversaryDto) { return this.service.create(user.id, dto) }
  @Patch(':id') update (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateAnniversaryDto) { return this.service.update(user.id, id, dto) }
  @Delete(':id') async remove (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Query('version') version: string) { await this.service.remove(user.id, id, Number(version)); return { deleted: true } }
}
