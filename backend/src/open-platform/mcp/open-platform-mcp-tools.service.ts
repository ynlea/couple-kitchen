import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { DishReviewRating, IngredientCategory, OrderStatus } from '@prisma/client'
import { ClassConstructor, plainToInstance } from 'class-transformer'
import { validate, ValidationError } from 'class-validator'
import { AdminMenuService } from '../../admin/admin-menu.service'
import {
  CreateAdminCategoryDto,
  CreateAdminDishDto,
  UpdateAdminCategoryDto,
  UpdateAdminDishDto,
} from '../../admin/dto/admin-menu.dto'
import { HouseholdOverviewService } from '../../admin/household-overview.service'
import { DishReviewsService } from '../../dish-reviews/dish-reviews.service'
import { HealthCycleService } from '../../health-cycle/health-cycle.service'
import { NotificationPreferencesService } from '../../notifications/notification-preferences.service'
import { NotificationsService } from '../../notifications/notifications.service'
import { OrdersService } from '../../orders/orders.service'
import { PrismaService } from '../../prisma/prisma.service'
import { UpsertDishRecipeDto } from '../../recipes/dto/recipe.dto'
import { RecipesService } from '../../recipes/recipes.service'
import {
  CreateShoppingListItemDto,
  ImportShoppingListDto,
  PreviewShoppingListDto,
  UpdateShoppingListItemDto,
} from '../../shopping-list/dto/shopping-list.dto'
import { ShoppingListService } from '../../shopping-list/shopping-list.service'
import { ToolboxMedicinesService } from '../../toolbox/toolbox-medicines.service'
import {
  OpenPlatformImagePurpose,
  UploadsService,
} from '../../uploads/uploads.service'
import { WorkTaskCompletionDto } from '../dto/work-task-completion.dto'
import { OpenPlatformKeyService } from '../open-platform-key.service'
import { AuthenticatedOpenClient } from '../types/authenticated-open-client'
import {
  JSON_RPC_ERROR_CODE,
  McpRpcError,
  McpToolCallResult,
  McpToolDefinition,
} from './mcp.types'

interface RegisteredMcpTool {
  definition: McpToolDefinition
  requiredScopes: readonly string[]
  requiredAnyScopes?: readonly string[]
  execute: (
    client: AuthenticatedOpenClient,
    args: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>
}

const MAX_MCP_DISH_IMAGES = 6
const IMAGE_PURPOSES = ['dish', 'recipe_step'] as const
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

const INGREDIENT_CATEGORIES = Object.values(IngredientCategory)
const ORDER_STATUSES = Object.values(OrderStatus)
const REVIEW_RATINGS = Object.values(DishReviewRating)
const RECIPE_DIFFICULTIES = ['easy', 'medium', 'hard'] as const

const SHOPPING_SOURCE_ENTRY_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['dishName'],
  properties: {
    orderId: { type: ['string', 'null'] },
    dishId: { type: ['string', 'null'] },
    dishName: { type: 'string', maxLength: 80 },
    quantity: { type: ['number', 'null'], minimum: 0 },
    unit: { type: ['string', 'null'], maxLength: 20 },
    quantityText: { type: ['string', 'null'], maxLength: 40 },
  },
}

@Injectable()
export class OpenPlatformMcpToolsService {
  private readonly tools: readonly RegisteredMcpTool[]
  private readonly toolMap: ReadonlyMap<string, RegisteredMcpTool>

  constructor(
    private readonly prisma: PrismaService,
    private readonly openPlatformKeyService: OpenPlatformKeyService,
    private readonly adminMenuService: AdminMenuService,
    private readonly householdOverviewService: HouseholdOverviewService,
    private readonly recipesService: RecipesService,
    private readonly shoppingListService: ShoppingListService,
    private readonly ordersService: OrdersService,
    private readonly dishReviewsService: DishReviewsService,
    private readonly healthCycleService: HealthCycleService,
    private readonly medicinesService: ToolboxMedicinesService,
    private readonly notificationsService: NotificationsService,
    private readonly notificationPreferencesService: NotificationPreferencesService,
    private readonly uploadsService: UploadsService,
  ) {
    this.tools = this.buildToolRegistry()
    this.toolMap = new Map(
      this.tools.map((tool) => [tool.definition.name, tool]),
    )
  }

  /** 按当前开放平台密钥权限动态返回可用工具列表 */
  listAuthorizedTools(client: AuthenticatedOpenClient): McpToolDefinition[] {
    return this.tools
      .filter((tool) => {
        const hasAll = this.openPlatformKeyService.hasAllScopes(
          client,
          tool.requiredScopes,
        )
        const hasAny =
          !tool.requiredAnyScopes?.length ||
          tool.requiredAnyScopes.some((scope) => client.scopes.includes(scope))
        return hasAll && hasAny
      })
      .map((tool) => tool.definition)
  }

  async callTool(
    client: AuthenticatedOpenClient,
    name: string,
    rawArgs: Record<string, unknown>,
    requestId?: string | number | null,
  ): Promise<McpToolCallResult> {
    const tool = this.toolMap.get(name)
    if (!tool) {
      throw new McpRpcError(
        JSON_RPC_ERROR_CODE.INVALID_PARAMS,
        `Unknown tool: ${name}`,
      )
    }

    const startedAt = Date.now()
    let statusCode = 200

    try {
      for (const scope of tool.requiredScopes) {
        this.openPlatformKeyService.assertScope(client, scope)
      }
      if (
        tool.requiredAnyScopes?.length &&
        !tool.requiredAnyScopes.some((scope) => client.scopes.includes(scope))
      ) {
        throw new UnauthorizedException(
          'Open Platform API key scope is insufficient.',
        )
      }

      const payload = await tool.execute(client, rawArgs)
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(payload, null, 2),
          },
        ],
        structuredContent: payload,
        isError: false,
      }
    } catch (error) {
      const mapped = this.mapToolExecutionError(error)
      statusCode = mapped.statusCode
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(mapped.body, null, 2),
          },
        ],
        structuredContent: mapped.body,
        isError: true,
      }
    } finally {
      await this.recordAuditSafely({
        keyId: client.keyId,
        keyPrefix: client.keyPrefix,
        ownerUserId: client.ownerUserId,
        householdId: client.householdId,
        method: 'MCP',
        path: `/api/v1/open/mcp#${name}`,
        statusCode,
        durationMs: Date.now() - startedAt,
        requestId:
          requestId === undefined || requestId === null
            ? null
            : String(requestId),
      })
    }
  }

  private buildToolRegistry(): RegisteredMcpTool[] {
    return [
      // ── 菜单与菜品 ─────────────────────────────────────────
      {
        requiredScopes: ['menu:read'],
        definition: {
          name: 'list_menu_categories',
          description: '获取当前家庭的菜品分类列表及每个分类下的菜品数量。',
          annotations: {
            title: '查看菜品分类',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              includeArchived: {
                type: 'boolean',
                description: '是否包含已归档分类，默认 false。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const includeArchived = this.readOptionalBoolean(
            args,
            'includeArchived',
            false,
          )
          const categories = await this.adminMenuService.listCategories(
            client.householdId,
          )
          const filtered = includeArchived
            ? categories
            : categories.filter((category) => !category.archivedAt)
          return {
            total: filtered.length,
            items: filtered.map((category) => ({
              id: category.id,
              name: category.name,
              sortOrder: category.sortOrder,
              archivedAt: category.archivedAt,
              dishCount: category.dishes.length,
            })),
          }
        },
      },
      {
        requiredScopes: ['menu:read'],
        definition: {
          name: 'list_dishes',
          description:
            '查询或搜索当前家庭菜单中的菜品，支持按分类、关键词（匹配菜名/简介/标签/菜谱食材名）及是否已有菜谱过滤。',
          annotations: {
            title: '查询菜品列表',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              categoryId: {
                type: 'string',
                description: '按分类 ID 过滤。',
              },
              keyword: {
                type: 'string',
                description: '按菜名、简介、标签或菜谱食材名模糊搜索。',
              },
              hasRecipe: {
                type: 'boolean',
                description: '过滤是否已录入菜谱。',
              },
              onlyActive: {
                type: 'boolean',
                description: '是否仅返回上架中的菜品，默认 true。',
              },
              includeArchived: {
                type: 'boolean',
                description: '是否包含已归档菜品，默认 false。',
              },
              limit: {
                type: 'integer',
                minimum: 1,
                maximum: 200,
                description: '最多返回条数，默认 50，最大 200。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const categoryId = this.readOptionalTrimmedString(args, 'categoryId')
          const keyword = this.readOptionalTrimmedString(
            args,
            'keyword',
          )?.toLowerCase()
          const hasRecipe = this.readOptionalBooleanOrUndefined(
            args,
            'hasRecipe',
          )
          const onlyActive = this.readOptionalBoolean(args, 'onlyActive', true)
          const includeArchived = this.readOptionalBoolean(
            args,
            'includeArchived',
            false,
          )
          const limit = this.readOptionalInt(args, 'limit', 50, 1, 200)

          const dishes = await this.prisma.dish.findMany({
            where: {
              categoryId: categoryId ?? undefined,
              ...(onlyActive ? { isActive: true } : {}),
              ...(includeArchived ? {} : { archivedAt: null }),
              category: {
                householdId: client.householdId,
                ...(includeArchived ? {} : { archivedAt: null }),
              },
            },
            orderBy: [
              { category: { sortOrder: 'asc' } },
              { sortOrder: 'asc' },
              { createdAt: 'asc' },
            ],
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                },
              },
              images: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  id: true,
                  imageUrl: true,
                  imageObjectKey: true,
                  sortOrder: true,
                },
              },
              recipe: {
                include: {
                  ingredients: {
                    orderBy: { sortOrder: 'asc' },
                    select: { name: true },
                  },
                },
              },
            },
          })

          const mapped = dishes
            .map((dish) => {
              const recipe = dish.recipe ?? null
              const ingredientNames = recipe
                ? [...new Set(recipe.ingredients.map((item) => item.name))]
                : []
              return {
                id: dish.id,
                categoryId: dish.categoryId,
                categoryName: dish.category.name,
                name: dish.name,
                description: dish.description,
                tags: dish.tags,
                imageUrl: dish.imageUrl ?? '',
                imageObjectKey: dish.imageObjectKey ?? null,
                images: (dish.images ?? []).map((image) => ({
                  id: image.id,
                  imageUrl: image.imageUrl,
                  imageObjectKey: image.imageObjectKey ?? null,
                  sortOrder: image.sortOrder,
                })),
                sortOrder: dish.sortOrder,
                isActive: dish.isActive,
                archivedAt: dish.archivedAt?.toISOString() ?? null,
                hasRecipe: Boolean(recipe),
                recipeVersion: recipe?.version ?? null,
                totalMinutes: recipe
                  ? this.recipesService.computeTotalMinutes(
                      recipe.prepMinutes,
                      recipe.cookMinutes,
                    )
                  : null,
                ingredientNames,
              }
            })
            .filter((item) => {
              if (hasRecipe !== undefined && item.hasRecipe !== hasRecipe) {
                return false
              }
              if (!keyword) {
                return true
              }
              const haystack = [
                item.name,
                item.description,
                item.categoryName,
                ...item.tags,
                ...item.ingredientNames,
              ]
                .join(' ')
                .toLowerCase()
              return haystack.includes(keyword)
            })

          const items = mapped.slice(0, limit)
          return {
            total: mapped.length,
            returned: items.length,
            items,
          }
        },
      },
      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'create_menu_category',
          description: '在当前家庭菜单中新建一个菜品分类。',
          annotations: {
            title: '新建菜品分类',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['name'],
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 40 },
              sortOrder: { type: 'integer', minimum: 0 },
            },
          },
        },
        execute: async (client, args) => {
          const dto = await this.validateDto(CreateAdminCategoryDto, {
            name: args.name,
            sortOrder: args.sortOrder,
          })
          const created = await this.adminMenuService.createCategory(
            client.householdId,
            dto,
          )
          return {
            category: {
              id: created.id,
              name: created.name,
              sortOrder: created.sortOrder,
              archivedAt: created.archivedAt,
            },
          }
        },
      },
      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'update_menu_category',
          description: '修改菜品分类的名称、排序值，或归档/从归档回收站恢复分类。',
          annotations: {
            title: '修改菜品分类',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['categoryId'],
            properties: {
              categoryId: { type: 'string', minLength: 1 },
              name: { type: 'string', minLength: 1, maxLength: 40 },
              sortOrder: { type: 'integer', minimum: 0 },
              archived: {
                type: 'boolean',
                description: '可选，true=归档隐藏，false=从归档回收站恢复。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const categoryId = this.readRequiredString(args, 'categoryId')
          if (
            args.name === undefined &&
            args.sortOrder === undefined &&
            args.archived === undefined
          ) {
            throw new BadRequestException(
              '请至少提供 name、sortOrder 或 archived 字段',
            )
          }
          const dto = await this.validateDto(UpdateAdminCategoryDto, {
            name: args.name,
            sortOrder: args.sortOrder,
            archived: args.archived,
          })
          const updated = await this.adminMenuService.updateCategory(
            client.householdId,
            categoryId,
            dto,
          )
          return {
            category: {
              id: updated.id,
              name: updated.name,
              sortOrder: updated.sortOrder,
              archivedAt: updated.archivedAt,
            },
          }
        },
      },
      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'delete_menu_category',
          description:
            '删除或归档指定菜品分类。默认 permanent=false 移入归档回收站（可恢复）；传 permanent=true 可彻底删除空分类（若分类下仍有菜品会提示先迁移或删除菜品）。',
          annotations: {
            title: '删除菜品分类',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['categoryId'],
            properties: {
              categoryId: { type: 'string', minLength: 1 },
              permanent: {
                type: 'boolean',
                description:
                  '是否物理彻底删除：默认 false（归档可恢复）；true 仅允许删除名下无菜品的空分类。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const categoryId = this.readRequiredString(args, 'categoryId')
          const permanent = this.readOptionalBoolean(args, 'permanent', false)
          return this.adminMenuService.deleteCategory(
            client.householdId,
            categoryId,
            permanent,
          )
        },
      },
      // ── 家庭图片上传 ─────────────────────────────────────────
      {
        requiredScopes: [],
        requiredAnyScopes: ['menu:write', 'recipe:write'],
        definition: {
          name: 'upload_image',
          description:
            '上传菜品图片或菜谱步骤图片至当前家庭对象存储，自动校验格式并生成缩略图，返回可绑定到菜品或菜谱的 objectKey 与 url。支持二选一：传公开 imageUrl（服务端安全代拉转存）或传 base64Data（支持 Data URL）；超大图也可直接调用 POST /api/v1/open/agent/uploads/image。',
          annotations: {
            title: '上传家庭图片',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: true,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              purpose: {
                type: 'string',
                enum: [...IMAGE_PURPOSES],
                description:
                  '图片用途：dish=菜品图片（需 menu:write，默认），recipe_step=菜谱步骤图（需 recipe:write）。',
              },
              imageUrl: {
                type: 'string',
                maxLength: 2048,
                description:
                  '公开可访问的 http/https 图片链接，服务端下载校验后转存进对象存储（与 base64Data 二选一）。',
              },
              base64Data: {
                type: 'string',
                description:
                  '图片 Base64 内容，支持 data:image/...;base64, 前缀（与 imageUrl 二选一，解码后不超过 10 MB）。',
              },
              filename: {
                type: 'string',
                maxLength: 120,
                description: '可选，原始文件名（例如 hongshaopaigu.jpg）。',
              },
              mimeType: {
                type: 'string',
                enum: [...IMAGE_MIME_TYPES],
                description: '可选，base64Data 对应的图片 MIME 类型。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const purpose: OpenPlatformImagePurpose =
            this.readOptionalEnum(args, 'purpose', IMAGE_PURPOSES) ?? 'dish'
          this.openPlatformKeyService.assertScope(
            client,
            purpose === 'dish' ? 'menu:write' : 'recipe:write',
          )

          const imageUrl = this.readOptionalTrimmedString(args, 'imageUrl')
          const base64Data = this.readOptionalTrimmedString(args, 'base64Data')
          if (Boolean(imageUrl) === Boolean(base64Data)) {
            throw new BadRequestException(
              '请二选一提供 imageUrl 或 base64Data 参数',
            )
          }

          const filename = this.readOptionalTrimmedString(args, 'filename')
          const mimeType = this.readOptionalEnum(
            args,
            'mimeType',
            IMAGE_MIME_TYPES,
          )

          const image = imageUrl
            ? await this.uploadsService.uploadHouseholdImageFromUrl({
                householdId: client.householdId,
                ownerUserId: client.ownerUserId,
                purpose,
                imageUrl,
                filename,
              })
            : await this.uploadsService.uploadHouseholdImageFromBase64({
                householdId: client.householdId,
                ownerUserId: client.ownerUserId,
                purpose,
                base64Data: base64Data as string,
                filename,
                mimeType,
              })

          return { purpose, image }
        },
      },

      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'create_dish',
          description:
            '在指定分类下创建一道新菜品（支持菜名、简介、标签、菜品图片对象键列表、排序与上架状态；图片请先通过 upload_image 或开放平台上传接口获取 objectKey）。',
          annotations: {
            title: '创建菜品',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['categoryId', 'name'],
            properties: {
              categoryId: { type: 'string', minLength: 1 },
              name: { type: 'string', minLength: 1, maxLength: 60 },
              description: { type: 'string', maxLength: 300 },
              tags: {
                type: 'array',
                maxItems: 8,
                items: { type: 'string', maxLength: 24 },
              },
              imageObjectKeys: {
                type: 'array',
                maxItems: MAX_MCP_DISH_IMAGES,
                items: { type: 'string', minLength: 1, maxLength: 512 },
                description:
                  '可选，菜品图片 objectKey 列表（最多 6 张，第 1 张自动作为封面）；仅接受本家庭已上传对象键。',
              },
              sortOrder: { type: 'integer', minimum: 0 },
              isActive: { type: 'boolean' },
            },
          },
        },
        execute: async (client, args) => {
          const images = this.buildScopedDishImagesInput(args.imageObjectKeys)
          const dto = await this.validateDto(CreateAdminDishDto, {
            categoryId: args.categoryId,
            name: args.name,
            description: args.description,
            tags: args.tags,
            ...(images !== undefined ? { images } : {}),
            sortOrder: args.sortOrder,
            isActive: args.isActive,
          })
          const dish = await this.adminMenuService.createDish(
            client.householdId,
            dto,
          )
          return { dish }
        },
      },
      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'update_dish',
          description:
            '更新菜品所属分类、名称、简介、标签、图片对象键列表、排序、上下架或归档状态（传 imageObjectKeys 可替换或传 [] 清空图片，不传则保留原图；传 archived 可归档或恢复）。',
          annotations: {
            title: '修改菜品',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
              categoryId: { type: 'string', minLength: 1 },
              name: { type: 'string', minLength: 1, maxLength: 60 },
              description: { type: 'string', maxLength: 300 },
              tags: {
                type: 'array',
                maxItems: 8,
                items: { type: 'string', maxLength: 24 },
              },
              imageObjectKeys: {
                type: 'array',
                maxItems: MAX_MCP_DISH_IMAGES,
                items: { type: 'string', minLength: 1, maxLength: 512 },
                description:
                  '可选，菜品图片 objectKey 列表（最多 6 张，第 1 张为封面，传 [] 清空图片，不传则保持原图）。',
              },
              sortOrder: { type: 'integer', minimum: 0 },
              isActive: { type: 'boolean' },
              archived: {
                type: 'boolean',
                description: '可选，true=归档隐藏，false=从归档回收站恢复。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          const images = this.buildScopedDishImagesInput(args.imageObjectKeys)
          // 显式屏蔽原始 imageUrl，仅允许通过本家庭对象键 imageObjectKeys 绑定图片
          const dto = await this.validateDto(UpdateAdminDishDto, {
            categoryId: args.categoryId,
            name: args.name,
            description: args.description,
            tags: args.tags,
            ...(images !== undefined ? { images } : {}),
            sortOrder: args.sortOrder,
            isActive: args.isActive,
            archived: args.archived,
          })
          const dish = await this.adminMenuService.updateDish(
            client.householdId,
            dishId,
            dto,
          )
          return { dish }
        },
      },
      {
        requiredScopes: ['menu:write'],
        definition: {
          name: 'delete_dish',
          description:
            '删除或归档指定菜品。默认 permanent=false 移入归档回收站（可恢复且保留历史订单）；传 permanent=true 可彻底删除无历史订单与评价引用的菜品（同时级联清理其图集和菜谱）。',
          annotations: {
            title: '删除菜品',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
              permanent: {
                type: 'boolean',
                description:
                  '是否物理彻底删除：默认 false（归档可恢复）；true 时若菜品无历史订单/评价引用则彻底删除。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          const permanent = this.readOptionalBoolean(args, 'permanent', false)
          return this.adminMenuService.deleteDish(
            client.householdId,
            dishId,
            permanent,
          )
        },
      },

      // ── 菜谱与烹饪 ─────────────────────────────────────────
      {
        requiredScopes: ['recipe:read'],
        definition: {
          name: 'get_dish_recipe',
          description:
            '获取指定菜品的完整结构化菜谱（含版本号 version、食材清单、分步做法）及最近一条「需调整」复盘提示。更新菜谱前应先调用此工具获取最新 version。',
          annotations: {
            title: '查看菜品菜谱',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          const [envelope, latestAdjustReview] = await Promise.all([
            this.recipesService.getAdminDishRecipe(client.householdId, dishId),
            this.recipesService.getLatestAdjustReviewForDish(
              client.householdId,
              dishId,
            ),
          ])
          return {
            dishId: envelope.dishId,
            dishName: envelope.dishName,
            recipe: envelope.recipe,
            latestAdjustReview,
          }
        },
      },
      {
        requiredScopes: ['recipe:write'],
        definition: {
          name: 'upsert_dish_recipe',
          description:
            '原子创建或整体更新指定菜品的菜谱（食材与步骤至少填一项）。新建时 expectedVersion 传 0 或省略；更新时必传当前 recipe.version 以通过乐观锁防覆盖。',
          annotations: {
            title: '创建或更新菜谱',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId', 'ingredients', 'steps'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
              expectedVersion: {
                type: 'integer',
                minimum: 0,
                description: '乐观锁版本号：新建传 0 或不传；更新传当前 version。',
              },
              servings: { type: 'integer', minimum: 1, maximum: 50 },
              prepMinutes: { type: ['integer', 'null'], minimum: 0, maximum: 1440 },
              cookMinutes: { type: ['integer', 'null'], minimum: 0, maximum: 1440 },
              difficulty: {
                type: ['string', 'null'],
                enum: [...RECIPE_DIFFICULTIES, null],
              },
              sourceName: { type: ['string', 'null'], maxLength: 80 },
              sourceUrl: { type: ['string', 'null'], maxLength: 512 },
              notes: { type: ['string', 'null'], maxLength: 1000 },
              ingredients: {
                type: 'array',
                maxItems: 80,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['name'],
                  properties: {
                    groupName: { type: ['string', 'null'], maxLength: 40 },
                    name: { type: 'string', minLength: 1, maxLength: 60 },
                    quantity: {
                      type: ['number', 'null'],
                      minimum: 0,
                      maximum: 100000,
                    },
                    unit: { type: ['string', 'null'], maxLength: 20 },
                    quantityText: { type: ['string', 'null'], maxLength: 40 },
                    prepNote: { type: ['string', 'null'], maxLength: 80 },
                    category: {
                      type: 'string',
                      enum: INGREDIENT_CATEGORIES,
                    },
                    isOptional: { type: 'boolean' },
                  },
                },
              },
              steps: {
                type: 'array',
                maxItems: 60,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['instruction'],
                  properties: {
                    sectionName: { type: ['string', 'null'], maxLength: 40 },
                    instruction: { type: 'string', minLength: 1, maxLength: 1000 },
                    imageObjectKey: {
                      type: ['string', 'null'],
                      maxLength: 512,
                      description:
                        '可选，步骤图片对象键；需先通过 upload_image 或开放平台上传接口获取，不接受外部图片链接。',
                    },
                    tip: { type: ['string', 'null'], maxLength: 300 },
                    durationSeconds: {
                      type: ['integer', 'null'],
                      minimum: 1,
                      maximum: 86400,
                    },
                  },
                },
              },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          const rawSteps = Array.isArray(args.steps)
            ? args.steps.map((step) => {
                if (!step || typeof step !== 'object') return step
                const item = step as Record<string, unknown>
                // 屏蔽未授权外部步骤图片链接，仅允许绑定本家庭对象存储的 imageObjectKey
                const imageObjectKey =
                  item.imageObjectKey === undefined ||
                  item.imageObjectKey === null
                    ? item.imageObjectKey
                    : typeof item.imageObjectKey === 'string'
                      ? item.imageObjectKey.trim() || null
                      : item.imageObjectKey
                return {
                  sectionName: item.sectionName,
                  instruction: item.instruction,
                  imageObjectKey,
                  tip: item.tip,
                  durationSeconds: item.durationSeconds,
                }
              })
            : args.steps

          const dto = await this.validateDto(UpsertDishRecipeDto, {
            expectedVersion: args.expectedVersion,
            servings: args.servings,
            prepMinutes: args.prepMinutes,
            cookMinutes: args.cookMinutes,
            difficulty: args.difficulty,
            sourceName: args.sourceName,
            sourceUrl: args.sourceUrl,
            notes: args.notes,
            ingredients: args.ingredients,
            steps: rawSteps,
          })
          const recipe = await this.recipesService.upsertRecipeForDish(
            client.householdId,
            dishId,
            client.ownerUserId,
            dto,
          )
          return { recipe }
        },
      },
      {
        requiredScopes: ['recipe:write'],
        definition: {
          name: 'delete_dish_recipe',
          description:
            '删除指定菜品的菜谱（食材与步骤），不会影响菜品本身与历史订单记录。',
          annotations: {
            title: '删除菜品菜谱',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          return this.recipesService.deleteRecipeForDish(
            client.householdId,
            dishId,
          )
        },
      },
      {
        requiredScopes: ['recipe:read', 'orders:read'],
        definition: {
          name: 'get_order_cooking_pack',
          description:
            '按订单 ID 一次拉取该顿订单全部菜品的菜谱、点单份数与各自最近一条「需调整」评价，适合做饭前总览。',
          annotations: {
            title: '获取订单烹饪包',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['orderId'],
            properties: {
              orderId: { type: 'string', minLength: 1 },
            },
          },
        },
        execute: async (client, args) => {
          const orderId = this.readRequiredString(args, 'orderId')
          const cookingPack =
            await this.recipesService.getOrderCookingPackForHousehold(
              client.householdId,
              orderId,
            )
          return { cookingPack }
        },
      },

      // ── 买菜清单 ─────────────────────────────────────────
      {
        requiredScopes: ['shopping-list:read'],
        definition: {
          name: 'get_shopping_list',
          description:
            '获取当前家庭共享买菜清单，包含未购/已购数量及按品类排序的全部清单项与来源菜品溯源。',
          annotations: {
            title: '查看买菜清单',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {},
          },
        },
        execute: async (client) => {
          const shoppingList =
            await this.shoppingListService.listItemsForHousehold(
              client.householdId,
            )
          return { ...shoppingList }
        },
      },
      {
        requiredScopes: ['shopping-list:read'],
        definition: {
          name: 'preview_shopping_list_import',
          description:
            '根据订单 ID 或菜品 ID（可选份数）预览合并后的待购食材候选项；调料与可选料 defaultSelected 默认为 false，且会标注未录菜谱的菜品及该订单是否已导入过。',
          annotations: {
            title: '预览买菜清单导入',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              orderId: { type: 'string', minLength: 1 },
              dishId: { type: 'string', minLength: 1 },
              servings: { type: 'integer', minimum: 1, maximum: 50 },
            },
          },
        },
        execute: async (client, args) => {
          const dto = await this.validateDto(PreviewShoppingListDto, {
            orderId: args.orderId,
            dishId: args.dishId,
            servings: args.servings,
          })
          const preview =
            await this.shoppingListService.previewImportForHousehold(
              client.householdId,
              dto,
            )
          return { ...preview }
        },
      },
      {
        requiredScopes: ['shopping-list:write'],
        definition: {
          name: 'import_shopping_list_items',
          description:
            '将确认要买的食材列表导入家庭共享买菜清单，服务端自动按「同名 + 同单位 + 未购」合并数量并保留来源溯源。建议先调用 preview_shopping_list_import 获取候选项。',
          annotations: {
            title: '导入食材到买菜清单',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['items'],
            properties: {
              items: {
                type: 'array',
                minItems: 1,
                maxItems: 120,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['name'],
                  properties: {
                    name: { type: 'string', minLength: 1, maxLength: 60 },
                    category: {
                      type: 'string',
                      enum: INGREDIENT_CATEGORIES,
                    },
                    quantity: {
                      type: ['number', 'null'],
                      minimum: 0,
                      maximum: 100000,
                    },
                    unit: { type: ['string', 'null'], maxLength: 20 },
                    quantityText: { type: ['string', 'null'], maxLength: 40 },
                    note: { type: ['string', 'null'], maxLength: 120 },
                    sourceEntries: {
                      type: 'array',
                      items: SHOPPING_SOURCE_ENTRY_SCHEMA,
                    },
                  },
                },
              },
            },
          },
        },
        execute: async (client, args) => {
          const dto = await this.validateDto(ImportShoppingListDto, {
            items: args.items,
          })
          const shoppingList =
            await this.shoppingListService.importItemsForHousehold(
              client.householdId,
              dto,
            )
          return { ...shoppingList }
        },
      },
      {
        requiredScopes: ['shopping-list:write'],
        definition: {
          name: 'add_shopping_list_item',
          description: '手工向家庭买菜清单新增一条采购项（例如牛奶、抽纸、水果等杂项）。',
          annotations: {
            title: '手工添加买菜项',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['name'],
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 60 },
              category: { type: 'string', enum: INGREDIENT_CATEGORIES },
              quantity: {
                type: ['number', 'null'],
                minimum: 0,
                maximum: 100000,
              },
              unit: { type: ['string', 'null'], maxLength: 20 },
              quantityText: { type: ['string', 'null'], maxLength: 40 },
              note: { type: ['string', 'null'], maxLength: 120 },
            },
          },
        },
        execute: async (client, args) => {
          const dto = await this.validateDto(CreateShoppingListItemDto, {
            name: args.name,
            category: args.category,
            quantity: args.quantity,
            unit: args.unit,
            quantityText: args.quantityText,
            note: args.note,
          })
          const item =
            await this.shoppingListService.createManualItemForHousehold(
              client.householdId,
              dto,
            )
          return { item }
        },
      },
      {
        requiredScopes: ['shopping-list:write'],
        definition: {
          name: 'update_shopping_list_item',
          description: '勾选/取消勾选买菜清单项，或修改其名称、品类、数量、单位与备注。',
          annotations: {
            title: '修改或勾选买菜项',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['itemId'],
            properties: {
              itemId: { type: 'string', minLength: 1 },
              name: { type: 'string', minLength: 1, maxLength: 60 },
              category: { type: 'string', enum: INGREDIENT_CATEGORIES },
              quantity: {
                type: ['number', 'null'],
                minimum: 0,
                maximum: 100000,
              },
              unit: { type: ['string', 'null'], maxLength: 20 },
              quantityText: { type: ['string', 'null'], maxLength: 40 },
              note: { type: ['string', 'null'], maxLength: 120 },
              isChecked: { type: 'boolean' },
            },
          },
        },
        execute: async (client, args) => {
          const itemId = this.readRequiredString(args, 'itemId')
          const dto = await this.validateDto(UpdateShoppingListItemDto, {
            name: args.name,
            category: args.category,
            quantity: args.quantity,
            unit: args.unit,
            quantityText: args.quantityText,
            note: args.note,
            isChecked: args.isChecked,
          })
          const item = await this.shoppingListService.updateItemForHousehold(
            client.householdId,
            client.ownerUserId,
            itemId,
            dto,
          )
          return { item }
        },
      },
      {
        requiredScopes: ['shopping-list:write'],
        definition: {
          name: 'delete_shopping_list_item',
          description: '从家庭买菜清单中删除单条记录。',
          annotations: {
            title: '删除单条买菜项',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['itemId'],
            properties: {
              itemId: { type: 'string', minLength: 1 },
            },
          },
        },
        execute: async (client, args) => {
          const itemId = this.readRequiredString(args, 'itemId')
          return this.shoppingListService.deleteItemForHousehold(
            client.householdId,
            itemId,
          )
        },
      },
      {
        requiredScopes: ['shopping-list:write'],
        definition: {
          name: 'clear_checked_shopping_list',
          description: '一键清空家庭买菜清单中所有已勾选（已买）的条目。',
          annotations: {
            title: '清空已购买菜项',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {},
          },
        },
        execute: async (client) => {
          const shoppingList =
            await this.shoppingListService.clearCheckedForHousehold(
              client.householdId,
            )
          return { ...shoppingList }
        },
      },

      // ── 家庭只读上下文与通知 ─────────────────────────────────
      {
        requiredScopes: ['household:summary:read'],
        definition: {
          name: 'get_household_summary',
          description:
            '获取当前家庭近 7 / 14 / 30 天的综合经营与生活概览（菜品、进行中订单、近期动态、需关注提醒）。',
          annotations: {
            title: '获取家庭概览',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              windowDays: {
                type: 'integer',
                enum: [7, 14, 30],
                description: '统计窗口天数，支持 7、14、30，默认 7。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const windowDays =
            args.windowDays === undefined
              ? undefined
              : this.readOptionalInt(args, 'windowDays', 7, 7, 30)
          const overview =
            await this.householdOverviewService.getOverviewForHousehold(
              client.householdId,
              windowDays,
            )
          return { overview }
        },
      },
      {
        requiredScopes: ['orders:read'],
        definition: {
          name: 'list_orders',
          description:
            '查看当前家庭的订单列表（只读，按创建时间倒序，支持按范围或状态筛选）。',
          annotations: {
            title: '查看订单列表',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              scope: {
                type: 'string',
                enum: ['active', 'history', 'all'],
                description: 'active=进行中，history=已完成或取消，all=全部（默认）。',
              },
              status: {
                type: 'string',
                enum: ORDER_STATUSES,
                description: '精确按订单状态过滤。',
              },
              limit: {
                type: 'integer',
                minimum: 1,
                maximum: 50,
                description: '返回条数上限，默认 20，最大 50。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const scope = this.readOptionalEnum(
            args,
            'scope',
            ['active', 'history', 'all'] as const,
          )
          const status = this.readOptionalEnum(
            args,
            'status',
            ORDER_STATUSES as readonly OrderStatus[],
          )
          const limit = this.readOptionalInt(args, 'limit', 20, 1, 50)
          const items = await this.ordersService.listOrdersForHousehold(
            client.householdId,
            { scope, status },
            limit,
          )
          return {
            total: items.length,
            items,
          }
        },
      },
      {
        requiredScopes: ['reviews:read'],
        definition: {
          name: 'get_dish_reviews',
          description:
            '获取指定菜品的历史评价统计（喜欢/一般/需调整数量）及最近评价内容。',
          annotations: {
            title: '查看菜品历史评价',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['dishId'],
            properties: {
              dishId: { type: 'string', minLength: 1 },
              rating: {
                type: 'string',
                enum: REVIEW_RATINGS,
                description: '可选，只查看指定评分类型的评价。',
              },
              limit: {
                type: 'integer',
                minimum: 1,
                maximum: 30,
                description: '返回评价条数，默认 10，最大 30。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const dishId = this.readRequiredString(args, 'dishId')
          const rating = this.readOptionalEnum(
            args,
            'rating',
            REVIEW_RATINGS as readonly DishReviewRating[],
          )
          const limit = this.readOptionalInt(args, 'limit', 10, 1, 30)
          const summary =
            await this.dishReviewsService.getReviewSummaryForHousehold(
              client.householdId,
              dishId,
              rating ? 0 : limit,
            )
          if (!rating) {
            return {
              dishId,
              summary: summary.summary,
              items: summary.recent,
            }
          }
          const page = await this.dishReviewsService.getReviewPageForHousehold(
            client.householdId,
            dishId,
            { rating, limit },
          )
          return {
            dishId,
            summary: summary.summary,
            items: page.items,
            hasMore: page.hasMore,
          }
        },
      },
      {
        requiredScopes: ['health-cycle:read'],
        definition: {
          name: 'get_health_cycle_daily_briefing',
          description: '获取当前家庭健康周期的指定日期（默认今天）每日简报。',
          annotations: {
            title: '查看健康周期日报',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              date: {
                type: 'string',
                pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                description: '可选，YYYY-MM-DD 格式日期，默认当天。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const date = this.readOptionalTrimmedString(args, 'date')
          if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            throw new BadRequestException('date 必须为 YYYY-MM-DD 格式')
          }
          const briefing =
            await this.healthCycleService.getDailyBriefingForHousehold(
              client.householdId,
              date,
            )
          return { briefing }
        },
      },
      {
        requiredScopes: ['medicines:read'],
        definition: {
          name: 'get_medicines_status',
          description:
            '获取当前家庭小药箱的常备药库存状态、低库存提醒及按目标天数测算的建议补购盒数。',
          annotations: {
            title: '查看小药箱库存',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            properties: {
              targetDays: {
                type: 'integer',
                minimum: 1,
                maximum: 999,
                description: '补购测算覆盖天数，默认 30 天。',
              },
            },
          },
        },
        execute: async (client, args) => {
          const targetDays =
            args.targetDays === undefined
              ? undefined
              : this.readOptionalInt(args, 'targetDays', 30, 1, 999)
          const calculator =
            await this.medicinesService.getCalculatorForHousehold(
              client.householdId,
              targetDays,
            )
          return { ...calculator }
        },
      },
      {
        requiredScopes: ['work-task:notify'],
        definition: {
          name: 'send_work_task_completion',
          description:
            '向当前密钥归属成员发送一条工作任务完成通知（通过已授权的微信订阅消息异步投递）。',
          annotations: {
            title: '发送任务完成通知',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
          },
          inputSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['taskId', 'taskName', 'startedAt', 'finishedAt', 'tip'],
            properties: {
              taskId: { type: 'string', minLength: 1, maxLength: 120 },
              taskName: { type: 'string', minLength: 1, maxLength: 20 },
              startedAt: {
                type: 'string',
                description: 'ISO 8601 时间字符串，例如 2026-12-05T14:30:00+08:00',
              },
              finishedAt: {
                type: 'string',
                description: 'ISO 8601 时间字符串，例如 2026-12-05T14:32:00+08:00',
              },
              tip: { type: 'string', minLength: 1, maxLength: 20 },
            },
          },
        },
        execute: async (client, args) => {
          const dto = await this.validateDto(WorkTaskCompletionDto, {
            taskId: args.taskId,
            taskName: args.taskName,
            startedAt: args.startedAt,
            finishedAt: args.finishedAt,
            tip: args.tip,
          })
          const preference =
            await this.notificationPreferencesService.getRuntimeSettings(
              client.ownerUserId,
            )
          const status =
            await this.notificationsService.publishWorkTaskCompletion({
              householdId: client.householdId,
              userId: client.ownerUserId,
              taskId: dto.taskId.trim(),
              taskName: dto.taskName.trim(),
              startedAt: dto.startedAt,
              finishedAt: dto.finishedAt,
              tip: dto.tip.trim(),
              enabled: preference.workTaskEnabled,
            })
          return { status }
        },
      },
    ]
  }

  private async validateDto<T extends object>(
    cls: ClassConstructor<T>,
    plain: Record<string, unknown>,
  ): Promise<T> {
    const instance = plainToInstance(cls, plain)
    const errors = await validate(instance, {
      whitelist: true,
      forbidUnknownValues: false,
    })
    if (errors.length > 0) {
      throw new BadRequestException(this.flattenValidationErrors(errors).join('; '))
    }
    return instance
  }

  private flattenValidationErrors(
    errors: ValidationError[],
    prefix = '',
  ): string[] {
    const messages: string[] = []
    for (const error of errors) {
      const path = prefix ? `${prefix}.${error.property}` : error.property
      if (error.constraints) {
        messages.push(
          ...Object.values(error.constraints).map((msg) => `${path}: ${msg}`),
        )
      }
      if (error.children?.length) {
        messages.push(...this.flattenValidationErrors(error.children, path))
      }
    }
    return messages
  }

  private mapToolExecutionError(error: unknown): {
    statusCode: number
    body: Record<string, unknown>
  } {
    if (error instanceof ConflictException) {
      const response = error.getResponse()
      if (response && typeof response === 'object') {
        const record = response as Record<string, unknown>
        return {
          statusCode: 409,
          body: {
            error: record.code ?? 'CONFLICT',
            message:
              typeof record.message === 'string'
                ? record.message
                : '资源版本冲突，请重新读取后再试',
            ...(record.currentVersion !== undefined
              ? {
                  currentVersion: record.currentVersion,
                  hint: '请先重新调用 get_dish_recipe 获取最新版本号，再传 expectedVersion 提交。',
                }
              : {}),
          },
        }
      }
      return {
        statusCode: 409,
        body: { error: 'CONFLICT', message: error.message },
      }
    }

    if (
      error instanceof UnauthorizedException ||
      error instanceof ForbiddenException
    ) {
      return {
        statusCode: 403,
        body: {
          error: 'INSUFFICIENT_SCOPE',
          message: error.message || '当前开放平台密钥权限不足',
        },
      }
    }

    if (error instanceof NotFoundException) {
      return {
        statusCode: 404,
        body: {
          error: 'NOT_FOUND',
          message: error.message || '目标资源不存在',
        },
      }
    }

    if (error instanceof BadRequestException) {
      const response = error.getResponse()
      const msg =
        typeof response === 'object' &&
        response !== null &&
        'message' in response
          ? Array.isArray((response as { message: unknown }).message)
            ? (response as { message: string[] }).message.join('; ')
            : String((response as { message: unknown }).message)
          : error.message
      return {
        statusCode: 400,
        body: {
          error: 'INVALID_ARGUMENTS',
          message: msg,
        },
      }
    }

    if (error instanceof HttpException) {
      return {
        statusCode: error.getStatus(),
        body: {
          error: 'HTTP_ERROR',
          message: error.message,
        },
      }
    }

    return {
      statusCode: 500,
      body: {
        error: 'INTERNAL_ERROR',
        message: '服务内部处理失败，请稍后重试',
      },
    }
  }

  private async recordAuditSafely(input: {
    keyId: string
    keyPrefix: string
    ownerUserId: string
    householdId: string
    method: string
    path: string
    statusCode: number
    durationMs: number
    requestId?: string | null
  }): Promise<void> {
    try {
      await this.openPlatformKeyService.recordCall(input)
    } catch {
      // 审计写入失败不阻断工具响应
    }
  }

  private buildScopedDishImagesInput(
    raw: unknown,
  ): Array<{ imageUrl: string; imageObjectKey: string }> | undefined {
    if (raw === undefined) {
      return undefined
    }
    if (!Array.isArray(raw)) {
      throw new BadRequestException('imageObjectKeys 必须为字符串数组')
    }
    if (raw.length > MAX_MCP_DISH_IMAGES) {
      throw new BadRequestException(
        `菜品图片最多支持 ${MAX_MCP_DISH_IMAGES} 张`,
      )
    }

    const seen = new Set<string>()
    const resolved: Array<{ imageUrl: string; imageObjectKey: string }> = []
    for (const item of raw) {
      if (typeof item !== 'string' || !item.trim()) {
        throw new BadRequestException('imageObjectKeys 中的每一项都必须是非空字符串')
      }
      const objectKey = item.trim()
      if (objectKey.length > 512) {
        throw new BadRequestException('imageObjectKey 长度不能超过 512 个字符')
      }
      if (seen.has(objectKey)) {
        throw new BadRequestException('菜品图片 objectKey 不能重复')
      }
      seen.add(objectKey)
      resolved.push({
        imageUrl: this.uploadsService.getPublicUrl(objectKey),
        imageObjectKey: objectKey,
      })
    }
    return resolved
  }

  private readRequiredString(
    args: Record<string, unknown>,
    key: string,
  ): string {
    const raw = args[key]
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new BadRequestException(`${key} 为必填非空字符串`)
    }
    return raw.trim()
  }

  private readOptionalTrimmedString(
    args: Record<string, unknown>,
    key: string,
  ): string | undefined {
    const raw = args[key]
    if (raw === undefined || raw === null) return undefined
    if (typeof raw !== 'string') {
      throw new BadRequestException(`${key} 必须为字符串`)
    }
    const trimmed = raw.trim()
    return trimmed || undefined
  }

  private readOptionalBoolean(
    args: Record<string, unknown>,
    key: string,
    fallback: boolean,
  ): boolean {
    const val = this.readOptionalBooleanOrUndefined(args, key)
    return val === undefined ? fallback : val
  }

  private readOptionalBooleanOrUndefined(
    args: Record<string, unknown>,
    key: string,
  ): boolean | undefined {
    const raw = args[key]
    if (raw === undefined || raw === null) return undefined
    if (typeof raw !== 'boolean') {
      throw new BadRequestException(`${key} 必须为布尔值`)
    }
    return raw
  }

  private readOptionalInt(
    args: Record<string, unknown>,
    key: string,
    fallback: number,
    min: number,
    max: number,
  ): number {
    const raw = args[key]
    if (raw === undefined || raw === null) return fallback
    if (typeof raw !== 'number' || !Number.isInteger(raw)) {
      throw new BadRequestException(`${key} 必须为整数`)
    }
    if (raw < min || raw > max) {
      throw new BadRequestException(`${key} 取值需在 ${min} 到 ${max} 之间`)
    }
    return raw
  }

  private readOptionalEnum<T extends string>(
    args: Record<string, unknown>,
    key: string,
    allowed: readonly T[],
  ): T | undefined {
    const raw = args[key]
    if (raw === undefined || raw === null) return undefined
    if (typeof raw !== 'string' || !allowed.includes(raw as T)) {
      throw new BadRequestException(`${key} 必须为以下值之一: ${allowed.join(', ')}`)
    }
    return raw as T
  }
}
