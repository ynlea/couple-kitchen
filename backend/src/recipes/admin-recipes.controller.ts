import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import {
  AdminDishRecipeEnvelopeResponseDto,
  DishRecipeResponseDto,
  UpsertDishRecipeDto,
} from './dto/recipe.dto'
import { RecipesService } from './recipes.service'

@ApiTags('admin-recipes')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/menu/dishes')
export class AdminRecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get(':dishId/recipe')
  @ApiOkResponse({
    description: 'Dish recipe for editing within the current household.',
    type: AdminDishRecipeEnvelopeResponseDto,
  })
  getDishRecipe(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('dishId') dishId: string,
  ): Promise<AdminDishRecipeEnvelopeResponseDto> {
    return this.recipesService.getAdminDishRecipe(admin.householdId, dishId)
  }

  @Put(':dishId/recipe')
  @ApiOkResponse({
    description:
      'Atomically upserts the dish recipe with optimistic version concurrency check.',
    type: DishRecipeResponseDto,
  })
  upsertDishRecipe(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('dishId') dishId: string,
    @Body() dto: UpsertDishRecipeDto,
  ): Promise<DishRecipeResponseDto> {
    return this.recipesService.upsertRecipeForDish(
      admin.householdId,
      dishId,
      admin.id,
      dto,
    )
  }

  @Delete(':dishId/recipe')
  @ApiOkResponse({
    description: 'Deletes the recipe attached to a household dish.',
  })
  deleteDishRecipe(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('dishId') dishId: string,
  ): Promise<{ deleted: boolean }> {
    return this.recipesService.deleteRecipeForDish(admin.householdId, dishId)
  }
}
