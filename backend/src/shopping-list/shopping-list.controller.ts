import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import {
  CreateShoppingListItemDto,
  ImportShoppingListDto,
  PreviewShoppingListDto,
  PreviewShoppingListResponseDto,
  ShoppingListItemResponseDto,
  ShoppingListResponseDto,
  UpdateShoppingListItemDto,
} from './dto/shopping-list.dto'
import { ShoppingListService } from './shopping-list.service'

@ApiTags('shopping-list')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('shopping-list')
export class ShoppingListController {
  constructor(private readonly shoppingListService: ShoppingListService) {}

  @Get()
  @ApiOkResponse({
    description: 'Current household shared shopping list.',
    type: ShoppingListResponseDto,
  })
  listItems(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShoppingListResponseDto> {
    return this.shoppingListService.listItems(user.id)
  }

  @Post('preview')
  @ApiOkResponse({
    description:
      'Previews ingredients from an order or dish before importing into the shopping list.',
    type: PreviewShoppingListResponseDto,
  })
  previewImport(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PreviewShoppingListDto,
  ): Promise<PreviewShoppingListResponseDto> {
    return this.shoppingListService.previewImport(user.id, dto)
  }

  @Post('import')
  @ApiOkResponse({
    description:
      'Imports selected ingredients into the household shopping list, merging matching unchecked items.',
    type: ShoppingListResponseDto,
  })
  importItems(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ImportShoppingListDto,
  ): Promise<ShoppingListResponseDto> {
    return this.shoppingListService.importItems(user.id, dto)
  }

  @Post('items')
  @ApiCreatedResponse({
    description: 'Adds a manual item to the household shopping list.',
    type: ShoppingListItemResponseDto,
  })
  createManualItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    return this.shoppingListService.createManualItem(user.id, dto)
  }

  @Patch('items/:itemId')
  @ApiOkResponse({
    description: 'Updates a shopping list item (including checked state).',
    type: ShoppingListItemResponseDto,
  })
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    return this.shoppingListService.updateItem(user.id, itemId, dto)
  }

  @Delete('items/:itemId')
  @ApiOkResponse({
    description: 'Deletes a shopping list item.',
  })
  deleteItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
  ): Promise<{ deleted: boolean }> {
    return this.shoppingListService.deleteItem(user.id, itemId)
  }

  @Post('clear-checked')
  @ApiOkResponse({
    description: 'Clears all checked items from the household shopping list.',
    type: ShoppingListResponseDto,
  })
  clearChecked(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShoppingListResponseDto> {
    return this.shoppingListService.clearChecked(user.id)
  }
}
