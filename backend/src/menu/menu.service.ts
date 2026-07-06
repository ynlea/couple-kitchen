import { Injectable, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { MenuCategoryResponseDto } from './dto/menu-response.dto'

@Injectable()
export class MenuService {
  constructor (
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService
  ) {}

  async listCategories (userId: string): Promise<MenuCategoryResponseDto[]> {
    const membership = await this.getCurrentMembershipOrThrow(userId)
    const categories = await this.findHouseholdCategories(membership.householdId)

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

  private findHouseholdCategories (householdId: string) {
    return this.prisma.dishCategory.findMany({
      where: {
        householdId,
        archivedAt: null
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ],
      include: {
        dishes: {
          where: {
            isActive: true,
            archivedAt: null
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
