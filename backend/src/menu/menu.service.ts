import { Injectable, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { DEFAULT_MENU_CATEGORIES } from './default-menu'
import { MenuCategoryResponseDto } from './dto/menu-response.dto'

const DEFAULT_MENU_CATEGORY_IDS = DEFAULT_MENU_CATEGORIES.map(category => category.id)

@Injectable()
export class MenuService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  async listCategories (userId: string): Promise<MenuCategoryResponseDto[]> {
    await this.getCurrentMembershipOrThrow(userId)
    const categories = await this.findSystemCategories()

    return categories.map(category => ({
      id: category.id,
      name: category.name,
      dishes: category.dishes.map(dish => ({
        id: dish.id,
        name: dish.name,
        description: dish.description,
        imageUrl: dish.imageUrl ?? '',
        tags: dish.tags
      }))
    }))
  }

  private async getCurrentMembershipOrThrow (userId: string) {
    const membership = await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }

  private findSystemCategories () {
    return this.prisma.dishCategory.findMany({
      where: {
        householdId: null,
        id: {
          in: DEFAULT_MENU_CATEGORY_IDS
        }
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ],
      include: {
        dishes: {
          where: {
            isActive: true
          },
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' }
          ]
        }
      }
    })
  }
}
