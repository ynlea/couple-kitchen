import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { MenuCategoryResponseDto } from './dto/menu-response.dto'
import { MenuService } from './menu.service'

@ApiTags('menu')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('menu')
export class MenuController {
  constructor (private readonly menuService: MenuService) {}

  @Get('categories')
  @ApiOkResponse({
    description: 'Default menu categories and dishes.',
    type: [MenuCategoryResponseDto]
  })
  listCategories (@CurrentUser() user: AuthenticatedUser): Promise<MenuCategoryResponseDto[]> {
    return this.menuService.listCategories(user.id)
  }
}
