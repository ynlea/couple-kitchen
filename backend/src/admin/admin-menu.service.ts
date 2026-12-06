import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import {
  AdminCategoryResponseDto,
  AdminDishImageInputDto,
  AdminDishResponseDto,
  CreateAdminCategoryDto,
  CreateAdminDishDto,
  UpdateAdminCategoryDto,
  UpdateAdminDishDto,
} from './dto/admin-menu.dto'

type CategoryWithDishes = Prisma.DishCategoryGetPayload<{
  include: {
    dishes: {
      include: {
        images: true
        recipe: { select: { id: true } }
      }
    }
  }
}>

type DishRecord = Prisma.DishGetPayload<{
  include: {
    images: true
    recipe: { select: { id: true } }
  }
}>

interface ResolvedDishImage {
  imageUrl: string
  imageObjectKey: string | null
}

const MAX_DISH_IMAGES = 6

@Injectable()
export class AdminMenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  async listCategories(
    householdId: string,
  ): Promise<AdminCategoryResponseDto[]> {
    const categories = await this.prisma.dishCategory.findMany({
      where: {
        householdId,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        dishes: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            images: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
            recipe: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    })

    return categories.map((category) => this.toCategoryResponse(category))
  }

  async createCategory(
    householdId: string,
    dto: CreateAdminCategoryDto,
  ): Promise<AdminCategoryResponseDto> {
    const name = this.normalizeRequiredText(
      dto.name,
      'Category name is required.',
    )
    const category = await this.prisma.dishCategory.create({
      data: {
        householdId,
        name,
        sortOrder: dto.sortOrder ?? 0,
      },
      include: {
        dishes: {
          include: {
            images: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
            recipe: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    })

    return this.toCategoryResponse(category)
  }

  async updateCategory(
    householdId: string,
    categoryId: string,
    dto: UpdateAdminCategoryDto,
  ): Promise<AdminCategoryResponseDto> {
    await this.getScopedCategoryOrThrow(householdId, categoryId)

    const category = await this.prisma.dishCategory.update({
      where: {
        id: categoryId,
      },
      data: {
        name:
          dto.name === undefined
            ? undefined
            : this.normalizeRequiredText(
                dto.name,
                'Category name is required.',
              ),
        sortOrder: dto.sortOrder,
        archivedAt:
          dto.archived === undefined
            ? undefined
            : dto.archived
              ? new Date()
              : null,
      },
      include: {
        dishes: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            images: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
            recipe: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    })

    return this.toCategoryResponse(category)
  }

  /** 归档或彻底删除菜品分类（彻底删除前要求分类下无菜品） */
  async deleteCategory(
    householdId: string,
    categoryId: string,
    permanent = false,
  ): Promise<{
    deleted: boolean
    archived: boolean
    categoryId: string
    category?: AdminCategoryResponseDto
  }> {
    await this.getScopedCategoryOrThrow(householdId, categoryId)

    if (!permanent) {
      const category = await this.updateCategory(householdId, categoryId, {
        archived: true,
      })
      return {
        deleted: false,
        archived: true,
        categoryId,
        category,
      }
    }

    const dishCount = await this.prisma.dish.count({
      where: { categoryId },
    })
    if (dishCount > 0) {
      throw new BadRequestException(
        '该分类下仍有菜品，无法彻底删除；请先迁移或删除分类下菜品，或使用归档模式（permanent=false）',
      )
    }

    await this.prisma.dishCategory.delete({
      where: { id: categoryId },
    })
    return {
      deleted: true,
      archived: false,
      categoryId,
    }
  }

  async listDishes(householdId: string): Promise<AdminDishResponseDto[]> {
    const dishes = await this.prisma.dish.findMany({
      where: {
        category: {
          householdId,
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
        recipe: {
          select: {
            id: true,
          },
        },
      },
    })

    return dishes.map((dish) => this.toDishResponse(dish))
  }

  async createDish(
    householdId: string,
    dto: CreateAdminDishDto,
  ): Promise<AdminDishResponseDto> {
    await this.getScopedCategoryOrThrow(householdId, dto.categoryId)
    const images =
      dto.images === undefined
        ? await this.resolveLegacyCreateImages(householdId, dto)
        : await this.resolveExplicitImages(householdId, dto.images)

    const dish = await this.prisma.$transaction(async (transaction) => {
      const createdDish = await transaction.dish.create({
        data: {
          categoryId: dto.categoryId,
          name: this.normalizeRequiredText(dto.name, 'Dish name is required.'),
          description: this.normalizeOptionalText(dto.description) ?? '',
          tags: this.normalizeTags(dto.tags),
          imageUrl: images[0]?.imageUrl ?? null,
          imageObjectKey: images[0]?.imageObjectKey ?? null,
          sortOrder: dto.sortOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
      })

      await this.replaceDishImages(transaction, createdDish.id, images)
      return transaction.dish.findUniqueOrThrow({
        where: {
          id: createdDish.id,
        },
        include: {
          images: {
            orderBy: {
              sortOrder: 'asc',
            },
          },
          recipe: {
            select: {
              id: true,
            },
          },
        },
      })
    })

    return this.toDishResponse(dish)
  }

  async updateDish(
    householdId: string,
    dishId: string,
    dto: UpdateAdminDishDto,
  ): Promise<AdminDishResponseDto> {
    const existingDish = await this.getScopedDishOrThrow(householdId, dishId)

    if (dto.categoryId) {
      await this.getScopedCategoryOrThrow(householdId, dto.categoryId)
    }

    const hasLegacyImageWrite =
      dto.imageUrl !== undefined || dto.imageObjectKey !== undefined
    const images =
      dto.images !== undefined
        ? await this.resolveExplicitImages(householdId, dto.images)
        : hasLegacyImageWrite
          ? await this.resolveLegacyUpdateImages(householdId, existingDish, dto)
          : undefined

    const dish = await this.prisma.$transaction(async (transaction) => {
      await transaction.dish.update({
        where: {
          id: dishId,
        },
        data: {
          categoryId: dto.categoryId,
          name:
            dto.name === undefined
              ? undefined
              : this.normalizeRequiredText(dto.name, 'Dish name is required.'),
          description:
            dto.description === undefined
              ? undefined
              : (this.normalizeOptionalText(dto.description) ?? ''),
          tags:
            dto.tags === undefined ? undefined : this.normalizeTags(dto.tags),
          imageUrl:
            images === undefined ? undefined : (images[0]?.imageUrl ?? null),
          imageObjectKey:
            images === undefined
              ? undefined
              : (images[0]?.imageObjectKey ?? null),
          sortOrder: dto.sortOrder,
          isActive: dto.isActive,
          archivedAt:
            dto.archived === undefined
              ? undefined
              : dto.archived
                ? new Date()
                : null,
        },
      })

      if (images !== undefined) {
        await this.replaceDishImages(transaction, dishId, images)
      }

      return transaction.dish.findUniqueOrThrow({
        where: {
          id: dishId,
        },
        include: {
          images: {
            orderBy: {
              sortOrder: 'asc',
            },
          },
          recipe: {
            select: {
              id: true,
            },
          },
        },
      })
    })

    return this.toDishResponse(dish)
  }

  /** 归档或彻底删除菜品（存在历史订单或评价引用时禁止物理删除） */
  async deleteDish(
    householdId: string,
    dishId: string,
    permanent = false,
  ): Promise<{
    deleted: boolean
    archived: boolean
    dishId: string
    dish?: AdminDishResponseDto
  }> {
    await this.getScopedDishOrThrow(householdId, dishId)

    if (!permanent) {
      const dish = await this.updateDish(householdId, dishId, {
        archived: true,
      })
      return {
        deleted: false,
        archived: true,
        dishId,
        dish,
      }
    }

    const [orderItemCount, reviewCount] = await Promise.all([
      this.prisma.orderItem.count({ where: { dishId } }),
      this.prisma.dishReview.count({ where: { dishId } }),
    ])
    if (orderItemCount > 0 || reviewCount > 0) {
      throw new BadRequestException(
        '该菜品已有历史订单或评价记录，无法彻底删除；请改用归档（permanent=false）以保留历史记录',
      )
    }

    await this.prisma.dish.delete({
      where: { id: dishId },
    })
    return {
      deleted: true,
      archived: false,
      dishId,
    }
  }

  private async getScopedCategoryOrThrow(
    householdId: string,
    categoryId: string,
  ) {
    const category = await this.prisma.dishCategory.findFirst({
      where: {
        id: categoryId,
        householdId,
      },
      select: {
        id: true,
      },
    })

    if (!category) {
      throw new NotFoundException('Category not found.')
    }

    return category
  }

  private async getScopedDishOrThrow(householdId: string, dishId: string) {
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        category: {
          householdId,
        },
      },
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
        recipe: {
          select: {
            id: true,
          },
        },
      },
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }

    return dish
  }

  private async resolveExplicitImages(
    householdId: string,
    inputs: AdminDishImageInputDto[],
  ): Promise<ResolvedDishImage[]> {
    if (inputs.length > MAX_DISH_IMAGES) {
      throw new BadRequestException(
        `A dish can have at most ${MAX_DISH_IMAGES} images.`,
      )
    }

    const images = await Promise.all(
      inputs.map(async (input) => {
        const imageUrl = this.normalizeOptionalText(input.imageUrl)

        if (!imageUrl) {
          throw new BadRequestException('Dish image URL is required.')
        }

        return this.resolveImage(householdId, imageUrl, input.imageObjectKey)
      }),
    )

    this.assertUniqueImages(images)
    return images
  }

  private async resolveLegacyCreateImages(
    householdId: string,
    dto: CreateAdminDishDto,
  ): Promise<ResolvedDishImage[]> {
    const imageUrl = this.normalizeOptionalText(dto.imageUrl)
    const objectKey = this.normalizeOptionalText(dto.imageObjectKey)

    if (!imageUrl && !objectKey) {
      return []
    }

    return [await this.resolveImage(householdId, imageUrl, objectKey)]
  }

  private async resolveLegacyUpdateImages(
    householdId: string,
    dish: DishRecord,
    dto: UpdateAdminDishDto,
  ): Promise<ResolvedDishImage[]> {
    const currentImages: ResolvedDishImage[] =
      dish.images.length > 0
        ? dish.images.map((image) => ({
            imageUrl: image.imageUrl,
            imageObjectKey: image.imageObjectKey,
          }))
        : dish.imageUrl
          ? [
              {
                imageUrl: dish.imageUrl,
                imageObjectKey: dish.imageObjectKey,
              },
            ]
          : []
    const currentCover = currentImages[0]
    const imageUrl =
      dto.imageUrl === undefined
        ? (currentCover?.imageUrl ?? this.normalizeOptionalText(dish.imageUrl))
        : this.normalizeOptionalText(dto.imageUrl)
    const imageObjectKey =
      dto.imageObjectKey === undefined
        ? dto.imageUrl === undefined || imageUrl === currentCover?.imageUrl
          ? (currentCover?.imageObjectKey ??
            this.normalizeOptionalText(dish.imageObjectKey))
          : null
        : this.normalizeOptionalText(dto.imageObjectKey)
    const nextImages =
      imageUrl || imageObjectKey
        ? [
            await this.resolveImage(householdId, imageUrl, imageObjectKey),
            ...currentImages.slice(1),
          ]
        : currentImages.slice(1)

    this.assertUniqueImages(nextImages)
    return nextImages
  }

  private async resolveImage(
    householdId: string,
    imageUrl: string | null,
    objectKey: string | null | undefined,
  ): Promise<ResolvedDishImage> {
    const normalizedObjectKey = this.normalizeOptionalText(
      objectKey ?? undefined,
    )

    if (!normalizedObjectKey) {
      if (!imageUrl) {
        throw new BadRequestException('Dish image URL is required.')
      }

      return {
        imageUrl,
        imageObjectKey: null,
      }
    }

    const uploadedObject = await this.uploadsService.findScopedObject(
      householdId,
      normalizedObjectKey,
    )

    if (!uploadedObject) {
      throw new BadRequestException(
        'Dish image object does not belong to this household.',
      )
    }

    return {
      imageUrl: this.uploadsService.getPublicUrl(normalizedObjectKey),
      imageObjectKey: normalizedObjectKey,
    }
  }

  private assertUniqueImages(images: ResolvedDishImage[]): void {
    const imageUrls = new Set<string>()
    const objectKeys = new Set<string>()

    for (const image of images) {
      if (
        imageUrls.has(image.imageUrl) ||
        (image.imageObjectKey !== null && objectKeys.has(image.imageObjectKey))
      ) {
        throw new BadRequestException(
          'Dish images must not contain duplicates.',
        )
      }

      imageUrls.add(image.imageUrl)

      if (image.imageObjectKey !== null) {
        objectKeys.add(image.imageObjectKey)
      }
    }
  }

  private async replaceDishImages(
    transaction: Prisma.TransactionClient,
    dishId: string,
    images: ResolvedDishImage[],
  ): Promise<void> {
    await transaction.dishImage.deleteMany({
      where: {
        dishId,
      },
    })

    if (images.length === 0) {
      return
    }

    await transaction.dishImage.createMany({
      data: images.map((image, sortOrder) => ({
        dishId,
        imageUrl: image.imageUrl,
        imageObjectKey: image.imageObjectKey,
        sortOrder,
      })),
    })
  }

  private toCategoryResponse(
    category: CategoryWithDishes,
  ): AdminCategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      sortOrder: category.sortOrder,
      archivedAt: category.archivedAt?.toISOString() ?? null,
      dishes: category.dishes.map((dish) => this.toDishResponse(dish)),
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    }
  }

  private toDishResponse(dish: DishRecord): AdminDishResponseDto {
    return {
      id: dish.id,
      categoryId: dish.categoryId,
      name: dish.name,
      description: dish.description,
      imageUrl: dish.imageUrl,
      imageObjectKey: dish.imageObjectKey,
      images: dish.images.map((image) => ({
        id: image.id,
        imageUrl: image.imageUrl,
        imageObjectKey: image.imageObjectKey,
        sortOrder: image.sortOrder,
      })),
      tags: dish.tags,
      sortOrder: dish.sortOrder,
      isActive: dish.isActive,
      hasRecipe: Boolean(dish.recipe),
      archivedAt: dish.archivedAt?.toISOString() ?? null,
      createdAt: dish.createdAt.toISOString(),
      updatedAt: dish.updatedAt.toISOString(),
    }
  }

  private normalizeRequiredText(value: string, message: string): string {
    const normalized = value.trim()

    if (!normalized) {
      throw new BadRequestException(message)
    }

    return normalized
  }

  private normalizeOptionalText(
    value: string | null | undefined,
  ): string | null {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }

  private normalizeTags(tags: string[] | undefined): string[] {
    return [...new Set((tags ?? []).map((tag) => tag.trim()).filter(Boolean))]
  }
}
