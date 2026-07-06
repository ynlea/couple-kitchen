import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Dish, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import {
  AdminCategoryResponseDto,
  AdminDishResponseDto,
  CreateAdminCategoryDto,
  CreateAdminDishDto,
  UpdateAdminCategoryDto,
  UpdateAdminDishDto
} from './dto/admin-menu.dto'

type CategoryWithDishes = Prisma.DishCategoryGetPayload<{
  include: {
    dishes: true
  }
}>

type DishRecord = Dish

@Injectable()
export class AdminMenuService {
  constructor (private readonly prisma: PrismaService) {}

  async listCategories (householdId: string): Promise<AdminCategoryResponseDto[]> {
    const categories = await this.prisma.dishCategory.findMany({
      where: {
        householdId
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ],
      include: {
        dishes: {
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' }
          ]
        }
      }
    })

    return categories.map(category => this.toCategoryResponse(category))
  }

  async createCategory (
    householdId: string,
    dto: CreateAdminCategoryDto
  ): Promise<AdminCategoryResponseDto> {
    const name = this.normalizeRequiredText(dto.name, 'Category name is required.')
    const category = await this.prisma.dishCategory.create({
      data: {
        householdId,
        name,
        sortOrder: dto.sortOrder ?? 0
      },
      include: {
        dishes: true
      }
    })

    return this.toCategoryResponse(category)
  }

  async updateCategory (
    householdId: string,
    categoryId: string,
    dto: UpdateAdminCategoryDto
  ): Promise<AdminCategoryResponseDto> {
    await this.getScopedCategoryOrThrow(householdId, categoryId)

    const category = await this.prisma.dishCategory.update({
      where: {
        id: categoryId
      },
      data: {
        name: dto.name === undefined
          ? undefined
          : this.normalizeRequiredText(dto.name, 'Category name is required.'),
        sortOrder: dto.sortOrder,
        archivedAt: dto.archived === undefined
          ? undefined
          : dto.archived ? new Date() : null
      },
      include: {
        dishes: {
          orderBy: [
            { sortOrder: 'asc' },
            { createdAt: 'asc' }
          ]
        }
      }
    })

    return this.toCategoryResponse(category)
  }

  async listDishes (householdId: string): Promise<AdminDishResponseDto[]> {
    const dishes = await this.prisma.dish.findMany({
      where: {
        category: {
          householdId
        }
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' }
      ]
    })

    return dishes.map(dish => this.toDishResponse(dish))
  }

  async createDish (
    householdId: string,
    dto: CreateAdminDishDto
  ): Promise<AdminDishResponseDto> {
    await this.getScopedCategoryOrThrow(householdId, dto.categoryId)
    await this.assertScopedImageObject(householdId, dto.imageObjectKey)

    const dish = await this.prisma.dish.create({
      data: {
        categoryId: dto.categoryId,
        name: this.normalizeRequiredText(dto.name, 'Dish name is required.'),
        description: this.normalizeOptionalText(dto.description) ?? '',
        tags: this.normalizeTags(dto.tags),
        imageUrl: this.normalizeOptionalText(dto.imageUrl),
        imageObjectKey: this.normalizeOptionalText(dto.imageObjectKey),
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true
      }
    })

    return this.toDishResponse(dish)
  }

  async updateDish (
    householdId: string,
    dishId: string,
    dto: UpdateAdminDishDto
  ): Promise<AdminDishResponseDto> {
    await this.getScopedDishOrThrow(householdId, dishId)

    if (dto.categoryId) {
      await this.getScopedCategoryOrThrow(householdId, dto.categoryId)
    }

    await this.assertScopedImageObject(householdId, dto.imageObjectKey)

    const dish = await this.prisma.dish.update({
      where: {
        id: dishId
      },
      data: {
        categoryId: dto.categoryId,
        name: dto.name === undefined
          ? undefined
          : this.normalizeRequiredText(dto.name, 'Dish name is required.'),
        description: dto.description === undefined
          ? undefined
          : this.normalizeOptionalText(dto.description) ?? '',
        tags: dto.tags === undefined ? undefined : this.normalizeTags(dto.tags),
        imageUrl: dto.imageUrl === undefined ? undefined : this.normalizeOptionalText(dto.imageUrl),
        imageObjectKey: dto.imageObjectKey === undefined
          ? undefined
          : this.normalizeOptionalText(dto.imageObjectKey),
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
        archivedAt: dto.archived === undefined
          ? undefined
          : dto.archived ? new Date() : null
      }
    })

    return this.toDishResponse(dish)
  }

  private async getScopedCategoryOrThrow (householdId: string, categoryId: string) {
    const category = await this.prisma.dishCategory.findFirst({
      where: {
        id: categoryId,
        householdId
      },
      select: {
        id: true
      }
    })

    if (!category) {
      throw new NotFoundException('Category not found.')
    }

    return category
  }

  private async getScopedDishOrThrow (householdId: string, dishId: string) {
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        category: {
          householdId
        }
      },
      select: {
        id: true
      }
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }

    return dish
  }

  private async assertScopedImageObject (
    householdId: string,
    objectKey: string | undefined
  ): Promise<void> {
    const normalizedObjectKey = this.normalizeOptionalText(objectKey)

    if (!normalizedObjectKey) {
      return
    }

    const uploadedObject = await this.prisma.uploadedObject.findFirst({
      where: {
        householdId,
        objectKey: normalizedObjectKey
      },
      select: {
        id: true
      }
    })

    if (!uploadedObject) {
      throw new BadRequestException('Dish image object does not belong to this household.')
    }
  }

  private toCategoryResponse (category: CategoryWithDishes): AdminCategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      sortOrder: category.sortOrder,
      archivedAt: category.archivedAt?.toISOString() ?? null,
      dishes: category.dishes.map(dish => this.toDishResponse(dish)),
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString()
    }
  }

  private toDishResponse (dish: DishRecord): AdminDishResponseDto {
    return {
      id: dish.id,
      categoryId: dish.categoryId,
      name: dish.name,
      description: dish.description,
      imageUrl: dish.imageUrl,
      imageObjectKey: dish.imageObjectKey,
      tags: dish.tags,
      sortOrder: dish.sortOrder,
      isActive: dish.isActive,
      archivedAt: dish.archivedAt?.toISOString() ?? null,
      createdAt: dish.createdAt.toISOString(),
      updatedAt: dish.updatedAt.toISOString()
    }
  }

  private normalizeRequiredText (value: string, message: string): string {
    const normalized = value.trim()

    if (!normalized) {
      throw new BadRequestException(message)
    }

    return normalized
  }

  private normalizeOptionalText (value: string | undefined): string | null {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }

  private normalizeTags (tags: string[] | undefined): string[] {
    return [...new Set((tags ?? [])
      .map(tag => tag.trim())
      .filter(Boolean))]
  }
}
