import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AuthenticatedUser } from '../auth/types/authenticated-user'
import { DishReviewsService } from './dish-reviews.service'
import { DishReviewResponseDto } from './dto/dish-review-response.dto'
import {
  DishReviewPageQueryDto,
  DishReviewPageResponseDto,
  DishReviewSummaryQueryDto,
  DishReviewSummaryResponseDto,
} from './dto/dish-review-history.dto'
import { UpsertDishReviewDto } from './dto/upsert-dish-review.dto'

@ApiTags('dish-reviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dish-reviews')
export class DishReviewsController {
  constructor(private readonly dishReviewsService: DishReviewsService) {}

  @Put('order-items/:orderItemId')
  @ApiOkResponse({
    description: 'Created or updated a review for an order item.',
    type: DishReviewResponseDto,
  })
  upsertReviewForOrderItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderItemId') orderItemId: string,
    @Body() dto: UpsertDishReviewDto,
  ): Promise<DishReviewResponseDto> {
    return this.dishReviewsService.upsertReviewForOrderItem(
      user.id,
      orderItemId,
      dto,
    )
  }

  @Get('dishes/:dishId')
  @ApiOkResponse({
    description: 'Review history for a dish in the current household.',
    type: [DishReviewResponseDto],
  })
  listReviewsForDish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dishId') dishId: string,
  ): Promise<DishReviewResponseDto[]> {
    return this.dishReviewsService.listReviewsForDish(user.id, dishId)
  }

  @Get('dishes/:dishId/summary')
  @ApiOkResponse({
    description:
      'Review totals and recent history for a dish in the current household.',
    type: DishReviewSummaryResponseDto,
  })
  getReviewSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dishId') dishId: string,
    @Query() query: DishReviewSummaryQueryDto,
  ): Promise<DishReviewSummaryResponseDto> {
    return this.dishReviewsService.getReviewSummary(
      user.id,
      dishId,
      query.recentLimit ?? 3,
    )
  }

  @Get('dishes/:dishId/page')
  @ApiOkResponse({
    description:
      'Stable cursor page of review history for a dish in the current household.',
    type: DishReviewPageResponseDto,
  })
  getReviewPage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dishId') dishId: string,
    @Query() query: DishReviewPageQueryDto,
  ): Promise<DishReviewPageResponseDto> {
    return this.dishReviewsService.getReviewPage(user.id, dishId, query)
  }
}
