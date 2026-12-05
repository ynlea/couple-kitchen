import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { CreateOrderDto } from './dto/create-order.dto'
import { OrderQueryDto } from './dto/order-query.dto'
import { OrderResponseDto } from './dto/order-response.dto'
import { UpdateOrderStatusDto } from './dto/update-order-status.dto'
import { OrdersService } from './orders.service'
import { OrderCookingPackResponseDto } from '../recipes/dto/recipe.dto'
import { RecipesService } from '../recipes/recipes.service'

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor (
    private readonly ordersService: OrdersService,
    private readonly recipesService: RecipesService
  ) {}

  @Post()
  @ApiCreatedResponse({
    description: 'Created an order for the current household.',
    type: OrderResponseDto
  })
  createOrder (
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrderDto
  ): Promise<OrderResponseDto> {
    return this.ordersService.createOrder(user.id, dto)
  }

  @Get()
  @ApiOkResponse({
    description: 'Orders for the current household.',
    type: [OrderResponseDto]
  })
  listOrders (
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: OrderQueryDto
  ): Promise<OrderResponseDto[]> {
    return this.ordersService.listOrders(user.id, query)
  }

  @Get(':id/cooking-pack')
  @ApiOkResponse({
    description: 'Cooking pack with recipes and latest adjustment notes for all dishes in an order.',
    type: OrderCookingPackResponseDto
  })
  getCookingPack (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string
  ): Promise<OrderCookingPackResponseDto> {
    return this.recipesService.getOrderCookingPack(user.id, orderId)
  }

  @Get(':id')
  @ApiOkResponse({
    description: 'Order detail for the current household.',
    type: OrderResponseDto
  })
  getOrder (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string
  ): Promise<OrderResponseDto> {
    return this.ordersService.getOrder(user.id, orderId)
  }

  @Post(':id/cancel')
  @ApiOkResponse({
    description: 'Cancelled an active order.',
    type: OrderResponseDto
  })
  cancelOrder (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string
  ): Promise<OrderResponseDto> {
    return this.ordersService.cancelOrder(user.id, orderId)
  }

  @Post(':id/advance')
  @ApiOkResponse({
    description: 'Advanced an order through the kitchen status flow.',
    type: OrderResponseDto
  })
  advanceOrder (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string
  ): Promise<OrderResponseDto> {
    return this.ordersService.advanceOrder(user.id, orderId)
  }

  @Patch(':id/status')
  @ApiOkResponse({
    description: 'Updated an order status.',
    type: OrderResponseDto
  })
  updateStatus (
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') orderId: string,
    @Body() dto: UpdateOrderStatusDto
  ): Promise<OrderResponseDto> {
    return this.ordersService.setOrderStatus(user.id, orderId, dto.status)
  }
}
