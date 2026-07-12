import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { DateWishesService } from './date-wishes.service'
import { CreateDateWishDto, DateWishQueryDto, ReorderDateWishesDto, UpdateDateWishDto } from './dto/date-wish.dto'

@ApiTags('date-wishes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('journal/wishes')
export class DateWishesController {
  constructor (private readonly service: DateWishesService) {}
  @Get() list (@CurrentUser() user: AuthenticatedUser, @Query() query: DateWishQueryDto) { return this.service.list(user.id, query) }
  @Post() create (@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDateWishDto) { return this.service.create(user.id, dto) }
  @Patch(':id') update (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateDateWishDto) { return this.service.update(user.id, id, dto) }
  @Post(':id/complete') complete (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body('version') version: number) { return this.service.complete(user.id, id, version) }
  @Post(':id/reopen') reopen (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body('version') version: number) { return this.service.reopen(user.id, id, version) }
  @Put('order') reorder (@CurrentUser() user: AuthenticatedUser, @Body() dto: ReorderDateWishesDto) { return this.service.reorder(user.id, dto) }
  @Delete(':id') async remove (@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Query('version') version: string) {
    await this.service.remove(user.id, id, Number(version))
    return { deleted: true }
  }
}
