import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { DishReviewRating, IngredientCategory, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import { UploadsService } from '../uploads/uploads.service'
import {
  AdminDishRecipeEnvelopeResponseDto,
  DishRecipeResponseDto,
  LatestAdjustReviewResponseDto,
  OrderCookingPackResponseDto,
  UpsertDishRecipeDto,
} from './dto/recipe.dto'

export type DishRecipeWithDetails = Prisma.DishRecipeGetPayload<{
  include: {
    ingredients: true
    steps: true
  }
}>

interface NormalizedStep {
  sectionName: string | null
  instruction: string
  imageUrl: string | null
  imageObjectKey: string | null
  tip: string | null
  durationSeconds: number | null
  sortOrder: number
}

interface NormalizedIngredient {
  groupName: string | null
  name: string
  quantity: Prisma.Decimal | null
  unit: string | null
  quantityText: string | null
  prepNote: string | null
  category: IngredientCategory
  isOptional: boolean
  sortOrder: number
}

@Injectable()
export class RecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
    private readonly uploadsService: UploadsService,
  ) {}

  async getAdminDishRecipe(
    householdId: string,
    dishId: string,
  ): Promise<AdminDishRecipeEnvelopeResponseDto> {
    const dish = await this.getScopedDishOrThrow(householdId, dishId)
    const recipe = await this.prisma.dishRecipe.findUnique({
      where: { dishId: dish.id },
      include: {
        ingredients: { orderBy: { sortOrder: 'asc' } },
        steps: { orderBy: { sortOrder: 'asc' } },
      },
    })

    return {
      dishId: dish.id,
      dishName: dish.name,
      recipe: recipe ? this.toRecipeResponse(recipe) : null,
    }
  }

  async upsertRecipeForDish(
    householdId: string,
    dishId: string,
    actorUserId: string | null,
    dto: UpsertDishRecipeDto,
  ): Promise<DishRecipeResponseDto> {
    const dish = await this.getScopedDishOrThrow(householdId, dishId)

    const ingredients = this.normalizeIngredients(dto.ingredients)
    const steps = await this.normalizeSteps(householdId, dto.steps)

    if (ingredients.length === 0 && steps.length === 0) {
      throw new BadRequestException('请至少添加一项食材或一个烹饪步骤')
    }

    const servings = dto.servings ?? 2
    const prepMinutes = dto.prepMinutes ?? null
    const cookMinutes = dto.cookMinutes ?? null
    const difficulty = dto.difficulty ?? null
    const sourceName = this.normalizeOptionalText(dto.sourceName)
    const sourceUrl = this.normalizeOptionalUrl(dto.sourceUrl)
    const notes = this.normalizeOptionalText(dto.notes)

    const saved = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.dishRecipe.findUnique({
        where: { dishId: dish.id },
      })

      if (!existing) {
        if (dto.expectedVersion !== undefined && dto.expectedVersion !== 0) {
          throw new ConflictException({
            message: '菜谱状态已变化，请刷新后重试',
            code: 'RECIPE_VERSION_CONFLICT',
            currentVersion: 0,
          })
        }

        const created = await tx.dishRecipe.create({
          data: {
            dishId: dish.id,
            householdId,
            version: 1,
            servings,
            prepMinutes,
            cookMinutes,
            difficulty,
            sourceName,
            sourceUrl,
            notes,
            updatedByUserId: actorUserId,
          },
        })

        await this.replaceRecipeChildren(tx, created.id, ingredients, steps)

        return tx.dishRecipe.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            ingredients: { orderBy: { sortOrder: 'asc' } },
            steps: { orderBy: { sortOrder: 'asc' } },
          },
        })
      }

      if (
        dto.expectedVersion === undefined ||
        dto.expectedVersion !== existing.version
      ) {
        throw new ConflictException({
          message: '菜谱已被其他成员更新，请刷新后再保存',
          code: 'RECIPE_VERSION_CONFLICT',
          currentVersion: existing.version,
          updatedAt: existing.updatedAt.toISOString(),
        })
      }

      // 使用带版本号条件的 updateMany 防止并发竞态静默覆盖
      const updated = await tx.dishRecipe.updateMany({
        where: {
          id: existing.id,
          version: existing.version,
        },
        data: {
          version: { increment: 1 },
          servings,
          prepMinutes,
          cookMinutes,
          difficulty,
          sourceName,
          sourceUrl,
          notes,
          updatedByUserId: actorUserId,
        },
      })

      if (updated.count === 0) {
        const latest = await tx.dishRecipe.findUnique({
          where: { id: existing.id },
        })
        throw new ConflictException({
          message: '菜谱已被其他成员更新，请刷新后再保存',
          code: 'RECIPE_VERSION_CONFLICT',
          currentVersion: latest?.version ?? existing.version,
          updatedAt: latest?.updatedAt.toISOString() ?? null,
        })
      }

      await this.replaceRecipeChildren(tx, existing.id, ingredients, steps)

      return tx.dishRecipe.findUniqueOrThrow({
        where: { id: existing.id },
        include: {
          ingredients: { orderBy: { sortOrder: 'asc' } },
          steps: { orderBy: { sortOrder: 'asc' } },
        },
      })
    })

    return this.toRecipeResponse(saved)
  }

  async deleteRecipeForDish(
    householdId: string,
    dishId: string,
  ): Promise<{ deleted: boolean }> {
    const dish = await this.getScopedDishOrThrow(householdId, dishId)
    const deleted = await this.prisma.dishRecipe.deleteMany({
      where: {
        dishId: dish.id,
        householdId,
      },
    })

    return { deleted: deleted.count > 0 }
  }

  async getLatestAdjustReviewForDish(
    householdId: string,
    dishId: string,
  ): Promise<LatestAdjustReviewResponseDto | null> {
    const review = await this.prisma.dishReview.findFirst({
      where: {
        householdId,
        dishId,
        rating: DishReviewRating.adjust,
        note: {
          not: null,
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        orderId: true,
        note: true,
        updatedAt: true,
      },
    })

    if (!review || !review.note?.trim()) {
      return null
    }

    return {
      id: review.id,
      orderId: review.orderId,
      note: review.note.trim(),
      updatedAt: review.updatedAt.toISOString(),
    }
  }

  async getOrderCookingPack(
    userId: string,
    orderId: string,
  ): Promise<OrderCookingPackResponseDto> {
    const membership =
      await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return this.getOrderCookingPackForHousehold(membership.householdId, orderId)
  }

  async getOrderCookingPackForHousehold(
    householdId: string,
    orderId: string,
  ): Promise<OrderCookingPackResponseDto> {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        householdId,
      },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            dish: {
              include: {
                recipe: {
                  include: {
                    ingredients: { orderBy: { sortOrder: 'asc' } },
                    steps: { orderBy: { sortOrder: 'asc' } },
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundException('Order not found.')
    }

    const dishIds = [...new Set(order.items.map((item) => item.dishId))]
    const adjustReviewMap = await this.getLatestAdjustReviewMap(
      householdId,
      dishIds,
    )

    return {
      orderId: order.id,
      mealLabel: order.mealLabel,
      status: order.status,
      note: order.note,
      items: order.items.map((item) => ({
        orderItemId: item.id,
        dishId: item.dishId,
        dishName: item.dish?.name ?? item.dishNameSnapshot,
        dishImageUrl: item.dish?.imageUrl ?? item.dishImageSnapshot ?? null,
        dishDescription: item.dish?.description ?? '',
        dishTags: item.dish?.tags ?? [],
        quantity: item.quantity,
        recipe: item.dish?.recipe
          ? this.toRecipeResponse(item.dish.recipe)
          : null,
        latestAdjustReview: adjustReviewMap.get(item.dishId) ?? null,
      })),
    }
  }

  computeTotalMinutes(
    prepMinutes: number | null | undefined,
    cookMinutes: number | null | undefined,
  ): number | null {
    const prep = typeof prepMinutes === 'number' ? prepMinutes : null
    const cook = typeof cookMinutes === 'number' ? cookMinutes : null

    if (prep === null && cook === null) {
      return null
    }

    return (prep ?? 0) + (cook ?? 0)
  }

  toRecipeResponse(recipe: DishRecipeWithDetails): DishRecipeResponseDto {
    return {
      id: recipe.id,
      dishId: recipe.dishId,
      version: recipe.version,
      servings: recipe.servings,
      prepMinutes: recipe.prepMinutes,
      cookMinutes: recipe.cookMinutes,
      totalMinutes: this.computeTotalMinutes(
        recipe.prepMinutes,
        recipe.cookMinutes,
      ),
      difficulty: recipe.difficulty,
      sourceName: recipe.sourceName,
      sourceUrl: recipe.sourceUrl,
      notes: recipe.notes,
      ingredients: recipe.ingredients.map((item) => ({
        id: item.id,
        groupName: item.groupName,
        name: item.name,
        quantity: item.quantity === null ? null : Number(item.quantity),
        unit: item.unit,
        quantityText: item.quantityText,
        prepNote: item.prepNote,
        category: item.category,
        isOptional: item.isOptional,
        sortOrder: item.sortOrder,
      })),
      steps: recipe.steps.map((step) => ({
        id: step.id,
        sectionName: step.sectionName,
        instruction: step.instruction,
        imageUrl: step.imageUrl,
        imageObjectKey: step.imageObjectKey,
        tip: step.tip,
        durationSeconds: step.durationSeconds,
        sortOrder: step.sortOrder,
      })),
      createdAt: recipe.createdAt.toISOString(),
      updatedAt: recipe.updatedAt.toISOString(),
    }
  }

  private async getLatestAdjustReviewMap(
    householdId: string,
    dishIds: string[],
  ): Promise<Map<string, LatestAdjustReviewResponseDto>> {
    const result = new Map<string, LatestAdjustReviewResponseDto>()
    if (dishIds.length === 0) {
      return result
    }

    const reviews = await this.prisma.dishReview.findMany({
      where: {
        householdId,
        dishId: { in: dishIds },
        rating: DishReviewRating.adjust,
        note: { not: null },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        dishId: true,
        orderId: true,
        note: true,
        updatedAt: true,
      },
    })

    for (const review of reviews) {
      if (result.has(review.dishId)) {
        continue
      }
      const trimmedNote = review.note?.trim()
      if (!trimmedNote) {
        continue
      }
      result.set(review.dishId, {
        id: review.id,
        orderId: review.orderId,
        note: trimmedNote,
        updatedAt: review.updatedAt.toISOString(),
      })
    }

    return result
  }

  private async getScopedDishOrThrow(householdId: string, dishId: string) {
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        archivedAt: null,
        category: {
          householdId,
        },
      },
      select: {
        id: true,
        name: true,
      },
    })

    if (!dish) {
      throw new NotFoundException('Dish not found.')
    }

    return dish
  }

  private normalizeIngredients(
    items: UpsertDishRecipeDto['ingredients'],
  ): NormalizedIngredient[] {
    const normalized: NormalizedIngredient[] = []

    for (const item of items) {
      const name = item.name.trim()
      if (!name) {
        throw new BadRequestException('食材名称不能为空')
      }

      const quantity =
        item.quantity === undefined || item.quantity === null
          ? null
          : new Prisma.Decimal(Number(item.quantity).toFixed(2))
      const unit = this.normalizeOptionalText(item.unit)
      const quantityText = this.normalizeOptionalText(item.quantityText)

      normalized.push({
        groupName: this.normalizeOptionalText(item.groupName),
        name,
        quantity,
        unit,
        quantityText,
        prepNote: this.normalizeOptionalText(item.prepNote),
        category: item.category ?? IngredientCategory.other,
        isOptional: Boolean(item.isOptional),
        sortOrder: normalized.length,
      })
    }

    return normalized
  }

  private async normalizeSteps(
    householdId: string,
    items: UpsertDishRecipeDto['steps'],
  ): Promise<NormalizedStep[]> {
    const normalized: NormalizedStep[] = []

    for (const item of items) {
      const instruction = item.instruction.trim()
      if (!instruction) {
        throw new BadRequestException('步骤说明不能为空')
      }

      const resolvedImage = await this.resolveOptionalStepImage(
        householdId,
        item.imageUrl,
        item.imageObjectKey,
      )

      normalized.push({
        sectionName: this.normalizeOptionalText(item.sectionName),
        instruction,
        imageUrl: resolvedImage.imageUrl,
        imageObjectKey: resolvedImage.imageObjectKey,
        tip: this.normalizeOptionalText(item.tip),
        durationSeconds:
          item.durationSeconds === undefined ? null : item.durationSeconds,
        sortOrder: normalized.length,
      })
    }

    return normalized
  }

  private async resolveOptionalStepImage(
    householdId: string,
    rawImageUrl: string | null | undefined,
    rawObjectKey: string | null | undefined,
  ): Promise<{ imageUrl: string | null; imageObjectKey: string | null }> {
    const objectKey = this.normalizeOptionalText(rawObjectKey)
    const imageUrl = this.normalizeOptionalText(rawImageUrl)

    if (!objectKey) {
      return {
        imageUrl,
        imageObjectKey: null,
      }
    }

    const uploadedObject = await this.uploadsService.findScopedObject(
      householdId,
      objectKey,
    )

    if (!uploadedObject) {
      throw new BadRequestException('步骤图片不属于当前家庭')
    }

    return {
      imageUrl: this.uploadsService.getPublicUrl(objectKey),
      imageObjectKey: objectKey,
    }
  }

  private async replaceRecipeChildren(
    tx: Prisma.TransactionClient,
    recipeId: string,
    ingredients: NormalizedIngredient[],
    steps: NormalizedStep[],
  ): Promise<void> {
    await tx.dishRecipeIngredient.deleteMany({ where: { recipeId } })
    await tx.dishRecipeStep.deleteMany({ where: { recipeId } })

    if (ingredients.length > 0) {
      await tx.dishRecipeIngredient.createMany({
        data: ingredients.map((item) => ({
          recipeId,
          ...item,
        })),
      })
    }

    if (steps.length > 0) {
      await tx.dishRecipeStep.createMany({
        data: steps.map((step) => ({
          recipeId,
          ...step,
        })),
      })
    }
  }

  private normalizeOptionalText(
    value: string | null | undefined,
  ): string | null {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }

  private normalizeOptionalUrl(
    value: string | null | undefined,
  ): string | null {
    const normalized = this.normalizeOptionalText(value)
    if (!normalized) {
      return null
    }

    try {
      const parsed = new URL(normalized)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new BadRequestException('菜谱来源链接仅支持 http 或 https')
      }
      return parsed.toString()
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error
      }
      throw new BadRequestException('菜谱来源链接格式不正确')
    }
  }
}
