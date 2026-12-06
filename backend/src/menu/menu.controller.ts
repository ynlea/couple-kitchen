import { Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  DishRecipeShareResponseDto,
  MenuCategoryResponseDto,
  MenuDishDetailResponseDto,
  SharedDishRecipeResponseDto,
} from './dto/menu-response.dto'
import { MenuService } from './menu.service'

@ApiTags('menu')
@Controller('menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('categories')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({
    description: 'Default menu categories and dishes.',
    type: [MenuCategoryResponseDto],
  })
  listCategories(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MenuCategoryResponseDto[]> {
    return this.menuService.listCategories(user.id)
  }

  @Get('dishes/:dishId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({
    description: 'Active dish detail for the current household.',
    type: MenuDishDetailResponseDto,
  })
  getDishDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dishId') dishId: string,
  ): Promise<MenuDishDetailResponseDto> {
    return this.menuService.getDishDetail(user.id, dishId)
  }

  @Post('dishes/:dishId/recipe-share')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({
    description: 'Create a temporary share token for a household dish recipe.',
    type: DishRecipeShareResponseDto,
  })
  createDishRecipeShare(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dishId') dishId: string,
  ): Promise<DishRecipeShareResponseDto> {
    return this.menuService.createDishRecipeShare(user.id, dishId)
  }

  @Get('shared-recipes/:token')
  @ApiOkResponse({
    description: 'Public temporary preview for a shared dish recipe.',
    type: SharedDishRecipeResponseDto,
  })
  getSharedDishRecipe(
    @Param('token') token: string,
    @Headers('authorization') authorization?: string,
  ): Promise<SharedDishRecipeResponseDto> {
    return this.menuService.getSharedDishRecipe(token, authorization)
  }
}
