import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { IngredientCategory, Prisma, ShoppingListItem } from '@prisma/client'
import { CurrentSessionService } from '../auth/current-session.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  CreateShoppingListItemDto,
  ImportShoppingListDto,
  PreviewShoppingListCandidateDto,
  PreviewShoppingListDto,
  PreviewShoppingListResponseDto,
  ShoppingListItemResponseDto,
  ShoppingListResponseDto,
  ShoppingListSourceEntryDto,
  UpdateShoppingListItemDto,
} from './dto/shopping-list.dto'

const CATEGORY_ORDER: Record<IngredientCategory, number> = {
  produce: 0,
  meat_egg: 1,
  seafood: 2,
  dairy_staple: 3,
  seasoning: 4,
  other: 5,
}

@Injectable()
export class ShoppingListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currentSessionService: CurrentSessionService,
  ) {}

  async listItems(userId: string): Promise<ShoppingListResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.listItemsForHousehold(membership.householdId)
  }

  async listItemsForHousehold(
    householdId: string,
  ): Promise<ShoppingListResponseDto> {
    return this.buildHouseholdListResponse(householdId)
  }

  async previewImport(
    userId: string,
    dto: PreviewShoppingListDto,
  ): Promise<PreviewShoppingListResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.previewImportForHousehold(membership.householdId, dto)
  }

  async previewImportForHousehold(
    householdId: string,
    dto: PreviewShoppingListDto,
  ): Promise<PreviewShoppingListResponseDto> {
    const orderId = dto.orderId?.trim()
    const dishId = dto.dishId?.trim()

    if (!orderId && !dishId) {
      throw new BadRequestException('请提供订单或菜品编号')
    }

    if (orderId) {
      return this.previewFromOrder(householdId, orderId)
    }

    return this.previewFromDish(householdId, dishId!, dto.servings)
  }

  async importItems(
    userId: string,
    dto: ImportShoppingListDto,
  ): Promise<ShoppingListResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.importItemsForHousehold(membership.householdId, dto)
  }

  async importItemsForHousehold(
    householdId: string,
    dto: ImportShoppingListDto,
  ): Promise<ShoppingListResponseDto> {

    await this.prisma.$transaction(async (tx) => {
      const existingUnchecked = await tx.shoppingListItem.findMany({
        where: {
          householdId,
          isChecked: false,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      })

      const uncheckedByKey = new Map<string, ShoppingListItem>()
      let maxSortOrder = 0

      for (const item of existingUnchecked) {
        if (item.sortOrder > maxSortOrder) {
          maxSortOrder = item.sortOrder
        }
        const key = this.buildMergeKey(
          item.name,
          item.unit,
          item.quantity !== null,
          item.quantityText,
        )
        if (!uncheckedByKey.has(key)) {
          uncheckedByKey.set(key, item)
        }
      }

      for (const raw of dto.items) {
        const name = raw.name.trim()
        if (!name) {
          continue
        }

        const unit = this.normalizeOptionalText(raw.unit)
        const quantity =
          raw.quantity === undefined || raw.quantity === null
            ? null
            : this.roundQuantity(raw.quantity)
        const quantityText = this.normalizeOptionalText(raw.quantityText)
        const note = this.normalizeOptionalText(raw.note)
        const category = raw.category ?? IngredientCategory.other
        const incomingSources = this.normalizeSourceEntries(raw.sourceEntries)

        const key = this.buildMergeKey(
          name,
          unit,
          quantity !== null,
          quantityText,
        )
        const matched = uncheckedByKey.get(key)

        if (matched) {
          const existingQty =
            matched.quantity === null ? null : Number(matched.quantity)
          const mergedQty =
            existingQty !== null && quantity !== null
              ? new Prisma.Decimal(
                  this.roundQuantity(existingQty + quantity).toFixed(2),
                )
              : matched.quantity
          const mergedSources = this.mergeSourceEntries(
            this.parseSourceEntries(matched.sourceEntries),
            incomingSources,
          )
          const mergedNote = matched.note || note

          const updated = await tx.shoppingListItem.update({
            where: { id: matched.id },
            data: {
              quantity: mergedQty,
              note: mergedNote,
              sourceEntries: mergedSources as unknown as Prisma.InputJsonValue,
            },
          })

          uncheckedByKey.set(key, updated)
          continue
        }

        maxSortOrder += 1
        const created = await tx.shoppingListItem.create({
          data: {
            householdId,
            name,
            category,
            quantity:
              quantity === null
                ? null
                : new Prisma.Decimal(quantity.toFixed(2)),
            unit,
            quantityText,
            note,
            isChecked: false,
            isManual: false,
            sourceEntries: incomingSources as unknown as Prisma.InputJsonValue,
            sortOrder: maxSortOrder,
          },
        })

        uncheckedByKey.set(key, created)
      }
    })

    return this.buildHouseholdListResponse(householdId)
  }

  async createManualItem(
    userId: string,
    dto: CreateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.createManualItemForHousehold(membership.householdId, dto)
  }

  async createManualItemForHousehold(
    householdId: string,
    dto: CreateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    const name = dto.name.trim()

    if (!name) {
      throw new BadRequestException('清单项名称不能为空')
    }

    const quantity =
      dto.quantity === undefined || dto.quantity === null
        ? null
        : new Prisma.Decimal(this.roundQuantity(dto.quantity).toFixed(2))

    const created = await this.prisma.shoppingListItem.create({
      data: {
        householdId,
        name,
        category: dto.category ?? IngredientCategory.other,
        quantity,
        unit: this.normalizeOptionalText(dto.unit),
        quantityText: this.normalizeOptionalText(dto.quantityText),
        note: this.normalizeOptionalText(dto.note),
        isChecked: false,
        isManual: true,
        sourceEntries: [],
      },
    })

    return this.toItemResponse(created)
  }

  async updateItem(
    userId: string,
    itemId: string,
    dto: UpdateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.updateItemForHousehold(
      membership.householdId,
      userId,
      itemId,
      dto,
    )
  }

  async updateItemForHousehold(
    householdId: string,
    actorUserId: string | null,
    itemId: string,
    dto: UpdateShoppingListItemDto,
  ): Promise<ShoppingListItemResponseDto> {
    const existing = await this.prisma.shoppingListItem.findFirst({
      where: {
        id: itemId,
        householdId,
      },
    })

    if (!existing) {
      throw new NotFoundException('买菜清单项不存在')
    }

    let nextName: string | undefined
    if (dto.name !== undefined) {
      const trimmed = dto.name.trim()
      if (!trimmed) {
        throw new BadRequestException('清单项名称不能为空')
      }
      nextName = trimmed
    }

    const updated = await this.prisma.shoppingListItem.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        category: dto.category,
        quantity:
          dto.quantity === undefined
            ? undefined
            : dto.quantity === null
              ? null
              : new Prisma.Decimal(
                  this.roundQuantity(dto.quantity).toFixed(2),
                ),
        unit:
          dto.unit === undefined
            ? undefined
            : this.normalizeOptionalText(dto.unit),
        quantityText:
          dto.quantityText === undefined
            ? undefined
            : this.normalizeOptionalText(dto.quantityText),
        note:
          dto.note === undefined
            ? undefined
            : this.normalizeOptionalText(dto.note),
        isChecked: dto.isChecked,
        checkedAt:
          dto.isChecked === undefined
            ? undefined
            : dto.isChecked
              ? new Date()
              : null,
        checkedByUserId:
          dto.isChecked === undefined
            ? undefined
            : dto.isChecked
              ? actorUserId
              : null,
      },
    })

    return this.toItemResponse(updated)
  }

  async deleteItem(
    userId: string,
    itemId: string,
  ): Promise<{ deleted: boolean }> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.deleteItemForHousehold(membership.householdId, itemId)
  }

  async deleteItemForHousehold(
    householdId: string,
    itemId: string,
  ): Promise<{ deleted: boolean }> {
    const deleted = await this.prisma.shoppingListItem.deleteMany({
      where: {
        id: itemId,
        householdId,
      },
    })

    return { deleted: deleted.count > 0 }
  }

  async clearChecked(userId: string): Promise<ShoppingListResponseDto> {
    const membership = await this.getMembershipOrThrow(userId)
    return this.clearCheckedForHousehold(membership.householdId)
  }

  async clearCheckedForHousehold(
    householdId: string,
  ): Promise<ShoppingListResponseDto> {
    await this.prisma.shoppingListItem.deleteMany({
      where: {
        householdId,
        isChecked: true,
      },
    })

    return this.buildHouseholdListResponse(householdId)
  }

  private async previewFromOrder(
    householdId: string,
    orderId: string,
  ): Promise<PreviewShoppingListResponseDto> {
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
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundException('订单不存在')
    }

    const existingUnchecked = await this.prisma.shoppingListItem.findMany({
      where: {
        householdId,
        isChecked: false,
      },
      select: {
        sourceEntries: true,
      },
    })

    const alreadyImportedOrder = existingUnchecked.some((row) =>
      this.parseSourceEntries(row.sourceEntries).some(
        (entry) => entry.orderId === order.id,
      ),
    )

    const dishesWithoutRecipe: string[] = []
    const candidateMap = new Map<string, PreviewShoppingListCandidateDto>()

    for (const orderItem of order.items) {
      const dishName = orderItem.dish?.name ?? orderItem.dishNameSnapshot
      const recipe = orderItem.dish?.recipe

      if (!recipe || recipe.ingredients.length === 0) {
        dishesWithoutRecipe.push(dishName)
        continue
      }

      const scale = Math.max(1, orderItem.quantity)

      for (const ing of recipe.ingredients) {
        const scaledQty =
          ing.quantity === null
            ? null
            : this.roundQuantity(Number(ing.quantity) * scale)
        this.appendPreviewCandidate(candidateMap, {
          name: ing.name,
          category: ing.category,
          quantity: scaledQty,
          unit: ing.unit,
          quantityText: ing.quantityText,
          prepNote: ing.prepNote,
          isOptional: ing.isOptional,
          sourceEntry: {
            orderId: order.id,
            dishId: orderItem.dishId,
            dishName,
            quantity: scaledQty,
            unit: ing.unit,
            quantityText: ing.quantityText,
          },
        })
      }
    }

    return {
      sourceLabel: `${order.mealLabel}（${order.items.length} 道菜）`,
      alreadyImportedOrder,
      dishesWithoutRecipe,
      items: this.sortPreviewCandidates([...candidateMap.values()]),
    }
  }

  private async previewFromDish(
    householdId: string,
    dishId: string,
    requestedServings?: number,
  ): Promise<PreviewShoppingListResponseDto> {
    const dish = await this.prisma.dish.findFirst({
      where: {
        id: dishId,
        archivedAt: null,
        category: {
          householdId,
        },
      },
      include: {
        recipe: {
          include: {
            ingredients: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    })

    if (!dish) {
      throw new NotFoundException('菜品不存在')
    }

    if (!dish.recipe || dish.recipe.ingredients.length === 0) {
      return {
        sourceLabel: dish.name,
        alreadyImportedOrder: false,
        dishesWithoutRecipe: [dish.name],
        items: [],
      }
    }

    const baseServings = Math.max(1, dish.recipe.servings)
    const targetServings = requestedServings ?? baseServings
    const scale = targetServings / baseServings
    const candidateMap = new Map<string, PreviewShoppingListCandidateDto>()

    for (const ing of dish.recipe.ingredients) {
      const scaledQty =
        ing.quantity === null
          ? null
          : this.roundQuantity(Number(ing.quantity) * scale)
      this.appendPreviewCandidate(candidateMap, {
        name: ing.name,
        category: ing.category,
        quantity: scaledQty,
        unit: ing.unit,
        quantityText: ing.quantityText,
        prepNote: ing.prepNote,
        isOptional: ing.isOptional,
        sourceEntry: {
          orderId: null,
          dishId: dish.id,
          dishName: dish.name,
          quantity: scaledQty,
          unit: ing.unit,
          quantityText: ing.quantityText,
        },
      })
    }

    return {
      sourceLabel: `${dish.name}（${targetServings} 人份）`,
      alreadyImportedOrder: false,
      dishesWithoutRecipe: [],
      items: this.sortPreviewCandidates([...candidateMap.values()]),
    }
  }

  private appendPreviewCandidate(
    map: Map<string, PreviewShoppingListCandidateDto>,
    input: {
      name: string
      category: IngredientCategory
      quantity: number | null
      unit: string | null
      quantityText: string | null
      prepNote: string | null
      isOptional: boolean
      sourceEntry: ShoppingListSourceEntryDto
    },
  ): void {
    const key = this.buildMergeKey(
      input.name,
      input.unit,
      input.quantity !== null,
      input.quantityText,
    )
    const existing = map.get(key)
    const isDefaultSelected =
      input.category !== IngredientCategory.seasoning && !input.isOptional

    if (!existing) {
      map.set(key, {
        key,
        name: input.name,
        category: input.category,
        quantity: input.quantity,
        unit: input.unit,
        quantityText: input.quantityText,
        prepNote: input.prepNote,
        isOptional: input.isOptional,
        defaultSelected: isDefaultSelected,
        sourceEntries: [input.sourceEntry],
      })
      return
    }

    if (existing.quantity !== null && input.quantity !== null) {
      existing.quantity = this.roundQuantity(existing.quantity + input.quantity)
    }
    if (!input.isOptional) {
      existing.isOptional = false
    }
    if (isDefaultSelected) {
      existing.defaultSelected = true
    }
    if (!existing.prepNote && input.prepNote) {
      existing.prepNote = input.prepNote
    }
    existing.sourceEntries.push(input.sourceEntry)
  }

  private sortPreviewCandidates(
    items: PreviewShoppingListCandidateDto[],
  ): PreviewShoppingListCandidateDto[] {
    return items.sort((left, right) => {
      if (left.defaultSelected !== right.defaultSelected) {
        return left.defaultSelected ? -1 : 1
      }
      const catDiff =
        CATEGORY_ORDER[left.category] - CATEGORY_ORDER[right.category]
      if (catDiff !== 0) {
        return catDiff
      }
      return left.name.localeCompare(right.name, 'zh-Hans-CN')
    })
  }

  private async buildHouseholdListResponse(
    householdId: string,
  ): Promise<ShoppingListResponseDto> {
    const rows = await this.prisma.shoppingListItem.findMany({
      where: { householdId },
      orderBy: [{ isChecked: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    })

    const sorted = [...rows].sort((left, right) => {
      if (left.isChecked !== right.isChecked) {
        return left.isChecked ? 1 : -1
      }
      const catDiff =
        CATEGORY_ORDER[left.category] - CATEGORY_ORDER[right.category]
      if (catDiff !== 0) {
        return catDiff
      }
      if (left.sortOrder !== right.sortOrder) {
        return left.sortOrder - right.sortOrder
      }
      return left.createdAt.getTime() - right.createdAt.getTime()
    })

    const items = sorted.map((row) => this.toItemResponse(row))
    const checkedCount = items.filter((item) => item.isChecked).length
    const uncheckedCount = items.length - checkedCount

    return {
      items,
      uncheckedCount,
      checkedCount,
      totalCount: items.length,
    }
  }

  private toItemResponse(item: ShoppingListItem): ShoppingListItemResponseDto {
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      quantity: item.quantity === null ? null : Number(item.quantity),
      unit: item.unit,
      quantityText: item.quantityText,
      note: item.note,
      isChecked: item.isChecked,
      checkedAt: item.checkedAt?.toISOString() ?? null,
      isManual: item.isManual,
      sourceEntries: this.parseSourceEntries(item.sourceEntries),
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    }
  }

  private buildMergeKey(
    name: string,
    unit: string | null | undefined,
    hasNumericQuantity: boolean,
    quantityText: string | null | undefined,
  ): string {
    const normalizedName = name.trim().toLowerCase()
    if (hasNumericQuantity) {
      const normalizedUnit = (unit ?? '').trim().toLowerCase()
      return `num::${normalizedName}::${normalizedUnit}`
    }
    const normalizedText = (quantityText ?? '').trim().toLowerCase()
    return `txt::${normalizedName}::${normalizedText}`
  }

  private roundQuantity(value: number): number {
    return Math.round(value * 100) / 100
  }

  private normalizeOptionalText(
    value: string | null | undefined,
  ): string | null {
    const normalized = value?.trim()
    return normalized ? normalized : null
  }

  private normalizeSourceEntries(
    entries: ShoppingListSourceEntryDto[] | undefined,
  ): ShoppingListSourceEntryDto[] {
    if (!entries || entries.length === 0) {
      return []
    }

    return entries
      .map((entry) => ({
        orderId: this.normalizeOptionalText(entry.orderId),
        dishId: this.normalizeOptionalText(entry.dishId),
        dishName: entry.dishName.trim(),
        quantity:
          entry.quantity === undefined || entry.quantity === null
            ? null
            : this.roundQuantity(entry.quantity),
        unit: this.normalizeOptionalText(entry.unit),
        quantityText: this.normalizeOptionalText(entry.quantityText),
      }))
      .filter((entry) => Boolean(entry.dishName))
  }

  private parseSourceEntries(raw: Prisma.JsonValue): ShoppingListSourceEntryDto[] {
    if (!Array.isArray(raw)) {
      return []
    }

    const parsed: ShoppingListSourceEntryDto[] = []
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        continue
      }
      const record = item as Record<string, unknown>
      if (typeof record.dishName !== 'string' || !record.dishName.trim()) {
        continue
      }
      parsed.push({
        orderId: typeof record.orderId === 'string' ? record.orderId : null,
        dishId: typeof record.dishId === 'string' ? record.dishId : null,
        dishName: record.dishName.trim(),
        quantity: typeof record.quantity === 'number' ? record.quantity : null,
        unit: typeof record.unit === 'string' ? record.unit : null,
        quantityText:
          typeof record.quantityText === 'string' ? record.quantityText : null,
      })
    }

    return parsed
  }

  private mergeSourceEntries(
    existing: ShoppingListSourceEntryDto[],
    incoming: ShoppingListSourceEntryDto[],
  ): ShoppingListSourceEntryDto[] {
    return [...existing, ...incoming].slice(-30)
  }

  private async getMembershipOrThrow(userId: string) {
    const membership =
      await this.currentSessionService.getCurrentMembershipForUserId(userId)

    if (!membership) {
      throw new NotFoundException('User does not belong to a household.')
    }

    return membership
  }
}
