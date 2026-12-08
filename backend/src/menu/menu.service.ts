import { Injectable, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { RecipesService } from '../recipes/recipes.service'
import {
  MenuCategoryResponseDto,
  MenuDishDetailResponseDto,
} from './dto/menu-response.dto'

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly recipesService: RecipesService,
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
