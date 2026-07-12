import { Injectable, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  MenuCategoryResponseDto,
  MenuDishDetailResponseDto,
} from './dto/menu-response.dto'

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
  ) {}

  async listCategories(userId: string): Promise<MenuCategoryResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const categories = await this.findHouseholdCategories(
      membership.householdId,
    )

    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      dishes: category.dishes.map((dish) => ({
        id: dish.id,
        name: dish.name,
        description: dish.description,
        imageUrl: dish.imageUrl ?? '',
        tags: dish.tags,
      })),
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
      },
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }

    return {
      id: dish.id,
      name: dish.name,
      description: dish.description,
      imageUrl: dish.imageUrl ?? '',
      tags: dish.tags,
      images: dish.images.map((image) => ({
        id: image.id,
        imageUrl: image.imageUrl,
        sortOrder: image.sortOrder,
      })),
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
        },
      },
    })
  }
}
