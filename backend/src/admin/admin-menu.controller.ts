import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentAdmin } from '../auth/decorators/current-admin.decorator'
import { WebAdminAuthGuard } from '../auth/guards/web-admin-auth.guard'
import { AuthenticatedAdmin } from '../auth/types/authenticated-admin'
import { AdminMenuService } from './admin-menu.service'
import {
  AdminCategoryResponseDto,
  AdminDishResponseDto,
  CreateAdminCategoryDto,
  CreateAdminDishDto,
  UpdateAdminCategoryDto,
  UpdateAdminDishDto
} from './dto/admin-menu.dto'

@ApiTags('admin-menu')
@ApiBearerAuth()
@UseGuards(WebAdminAuthGuard)
@Controller('admin/menu')
export class AdminMenuController {
  constructor (private readonly adminMenuService: AdminMenuService) {}

  @Get('categories')
  @ApiOkResponse({
    description: 'Current household admin categories.',
    type: [AdminCategoryResponseDto]
  })
  listCategories (@CurrentAdmin() admin: AuthenticatedAdmin): Promise<AdminCategoryResponseDto[]> {
    return this.adminMenuService.listCategories(admin.householdId)
  }

  @Post('categories')
  @ApiCreatedResponse({
    description: 'Created a household category.',
    type: AdminCategoryResponseDto
  })
  createCategory (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateAdminCategoryDto
  ): Promise<AdminCategoryResponseDto> {
    return this.adminMenuService.createCategory(admin.householdId, dto)
  }

  @Patch('categories/:categoryId')
  @ApiOkResponse({
    description: 'Updated a household category.',
    type: AdminCategoryResponseDto
  })
  updateCategory (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('categoryId') categoryId: string,
    @Body() dto: UpdateAdminCategoryDto
  ): Promise<AdminCategoryResponseDto> {
    return this.adminMenuService.updateCategory(admin.householdId, categoryId, dto)
  }

  @Get('dishes')
  @ApiOkResponse({
    description: 'Current household admin dishes.',
    type: [AdminDishResponseDto]
  })
  listDishes (@CurrentAdmin() admin: AuthenticatedAdmin): Promise<AdminDishResponseDto[]> {
    return this.adminMenuService.listDishes(admin.householdId)
  }

  @Post('dishes')
  @ApiCreatedResponse({
    description: 'Created a household dish.',
    type: AdminDishResponseDto
  })
  createDish (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateAdminDishDto
  ): Promise<AdminDishResponseDto> {
    return this.adminMenuService.createDish(admin.householdId, dto)
  }

  @Patch('dishes/:dishId')
  @ApiOkResponse({
    description: 'Updated a household dish.',
    type: AdminDishResponseDto
  })
  updateDish (
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('dishId') dishId: string,
    @Body() dto: UpdateAdminDishDto
  ): Promise<AdminDishResponseDto> {
    return this.adminMenuService.updateDish(admin.householdId, dishId, dto)
  }
}
