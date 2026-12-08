import {
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common'
import { CurrentSessionService } from '../auth/current-session.service'
import { JwtTokenService } from '../auth/jwt-token.service'
import { FeatureFlagsService } from '../feature-flags/feature-flags.service'
import { PrismaService } from '../prisma/prisma.service'
import { RecipesService } from '../recipes/recipes.service'
import {
  DishRecipeShareResponseDto,
  MenuCategoryResponseDto,
  MenuDishDetailResponseDto,
  SharedDishRecipeResponseDto,
} from './dto/menu-response.dto'

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly recipesService: RecipesService,
    private readonly jwtTokenService: JwtTokenService,
    @Optional() private readonly featureFlagsService?: FeatureFlagsService,
  ) {}

  async listCategories(userId: string): Promise<MenuCategoryResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const categories = await this.findHouseholdCategories(
      membership.householdId,
    )

    return categories
      .filter((category) => category.dishes.length > 0)
      .map((category) => ({
        id: category.id,
        name: category.name,
        dishes: category.dishes.map((dish) => {
          const recipe = dish.recipe ?? null
          const ingredientNames = recipe
            ? [...new Set(recipe.ingredients.map((item) => item.name))]
            : []
          return {
            id: dish.id,
            name: dish.name,
            description: dish.description,
            imageUrl: dish.imageUrl ?? '',
            tags: dish.tags,
            hasRecipe: Boolean(recipe),
            totalMinutes: recipe
              ? this.recipesService.computeTotalMinutes(
                  recipe.prepMinutes,
                  recipe.cookMinutes,
                )
              : null,
            ingredientNames,
          }
        }),
      }))
  }

  async getDishDetail(
    userId: string,
    dishId: string,
  ): Promise<MenuDishDetailResponseDto> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        isActive: true,
        archivedAt: null,
        category: {
          householdId: membership.householdId,
          archivedAt: null,
        },
      },
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
        recipe: {
          include: {
            ingredients: { orderBy: { sortOrder: 'asc' } },
            steps: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }

    const recipe = dish.recipe
      ? this.recipesService.toRecipeResponse(dish.recipe)
      : null
    const latestAdjustReview =
      await this.recipesService.getLatestAdjustReviewForDish(
        membership.householdId,
        dish.id,
      )

    return {
      id: dish.id,
      name: dish.name,
      description: dish.description,
      imageUrl: dish.imageUrl ?? '',
      tags: dish.tags,
      hasRecipe: Boolean(recipe),
      totalMinutes: recipe?.totalMinutes ?? null,
      ingredientNames: recipe
        ? [...new Set(recipe.ingredients.map((item) => item.name))]
        : [],
      images: dish.images.map((image) => ({
        id: image.id,
        imageUrl: image.imageUrl,
        sortOrder: image.sortOrder,
      })),
      recipe,
      latestAdjustReview,
    }
  }

  /** 为当前家庭内已有菜谱的菜品生成临时分享令牌，供微信好友免注册预览。 */
  async createDishRecipeShare(
    userId: string,
    dishId: string,
  ): Promise<DishRecipeShareResponseDto> {
    await this.assertRecipeSharingEnabled()
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        isActive: true,
        archivedAt: null,
        category: {
          householdId: membership.householdId,
          archivedAt: null,
        },
      },
      select: {
        id: true,
        recipe: {
          select: { id: true },
        },
      },
    })

    if (!dish) {
      throw new NotFoundException('菜品不存在或已下架')
    }

    if (!dish.recipe) {
      throw new NotFoundException('这道菜还没有菜谱，暂不能分享')
    }

    const signed = this.jwtTokenService.signRecipeShareToken({
      dishId: dish.id,
      householdId: membership.householdId,
    })

    return {
      shareToken: signed.token,
      expiresAt: signed.expiresAt,
    }
  }

  /**
   * 通过临时分享令牌查看单道菜谱：
   * - 同家庭已登录成员直接返回完整家庭视图（含上次复盘提示），前端直进正式菜谱页
   * - 未注册用户或其他家庭成员返回脱敏临时预览（剥离家庭私有评价）
   */
  async getSharedDishRecipe(
    token: string,
    authorization?: string,
  ): Promise<SharedDishRecipeResponseDto> {
    await this.assertRecipeSharingEnabled()
    let payload: ReturnType<JwtTokenService['verifyRecipeShareToken']>
    try {
      payload = this.jwtTokenService.verifyRecipeShareToken(token)
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw new GoneException('分享链接已过期或无效')
      }
      throw error
    }

    const dish = await this.prisma.dish.findFirst({
      where: {
        id: payload.dishId,
        isActive: true,
        archivedAt: null,
        category: {
          householdId: payload.householdId,
          archivedAt: null,
        },
      },
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
        recipe: {
          include: {
            ingredients: { orderBy: { sortOrder: 'asc' } },
            steps: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    })

    if (!dish || !dish.recipe) {
      throw new NotFoundException('菜谱已下架或暂不可查看')
    }

    const isSameHouseholdViewer = await this.isSameHouseholdBearerViewer(
      authorization,
      payload.householdId,
    )
    const recipe = this.recipesService.toRecipeResponse(dish.recipe)
    const latestAdjustReview = isSameHouseholdViewer
      ? await this.recipesService.getLatestAdjustReviewForDish(
          payload.householdId,
          dish.id,
        )
      : null

    return {
      id: dish.id,
      name: dish.name,
      description: dish.description,
      imageUrl: dish.imageUrl ?? '',
      tags: dish.tags,
      hasRecipe: true,
      totalMinutes: recipe.totalMinutes,
      ingredientNames: [...new Set(recipe.ingredients.map((item) => item.name))],
      images: dish.images.map((image) => ({
        id: image.id,
        imageUrl: image.imageUrl,
        sortOrder: image.sortOrder,
      })),
      recipe,
      latestAdjustReview,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      viewerScope: isSameHouseholdViewer ? 'household' : 'preview',
    }
  }

  private async assertRecipeSharingEnabled(): Promise<void> {
    if (
      this.featureFlagsService &&
      !(await this.featureFlagsService.isSharingEnabled())
    ) {
      throw new ForbiddenException('当前未开启菜谱分享功能')
    }
  }

  private async isSameHouseholdBearerViewer(
    authorization: string | undefined,
    targetHouseholdId: string,
  ): Promise<boolean> {
    if (!authorization) return false
    const match = authorization.trim().match(/^Bearer\s+(.+)$/i)
    const bearerToken = match?.[1]?.trim()
    if (!bearerToken) return false

    try {
      const authPayload = this.jwtTokenService.verifyAccessToken(bearerToken)
      const membership =
        await this.currentSessionService.getCurrentMembershipForUserId(
          authPayload.sub,
        )
      return membership?.householdId === targetHouseholdId
    } catch {
      return false
    }
  }

  private async getCurrentMembershipOrThrow(userId: string) {
    const membership =
      await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private findHouseholdCategories(householdId: string) {
    return this.prisma.dishCategory.findMany({
      where: {
        householdId,
        archivedAt: null,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        dishes: {
          where: {
            isActive: true,
            archivedAt: null,
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            recipe: {
              select: {
                id: true,
                prepMinutes: true,
                cookMinutes: true,
                ingredients: {
                  orderBy: { sortOrder: 'asc' },
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    })
  }
}
