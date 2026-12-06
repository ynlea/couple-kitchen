import { ConflictException } from '@nestjs/common'
import { AdminMenuService } from '../src/admin/admin-menu.service'
import { HouseholdOverviewService } from '../src/admin/household-overview.service'
import { DishReviewsService } from '../src/dish-reviews/dish-reviews.service'
import { HealthCycleService } from '../src/health-cycle/health-cycle.service'
import { NotificationPreferencesService } from '../src/notifications/notification-preferences.service'
import { NotificationsService } from '../src/notifications/notifications.service'
import { JSON_RPC_ERROR_CODE } from '../src/open-platform/mcp/mcp.types'
import { OpenPlatformMcpController } from '../src/open-platform/mcp/open-platform-mcp.controller'
import { OpenPlatformMcpService } from '../src/open-platform/mcp/open-platform-mcp.service'
import { OpenPlatformMcpToolsService } from '../src/open-platform/mcp/open-platform-mcp-tools.service'
import { OpenPlatformKeyService } from '../src/open-platform/open-platform-key.service'
import { AuthenticatedOpenClient } from '../src/open-platform/types/authenticated-open-client'
import { OrdersService } from '../src/orders/orders.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { RecipesService } from '../src/recipes/recipes.service'
import { ShoppingListService } from '../src/shopping-list/shopping-list.service'
import { ToolboxMedicinesService } from '../src/toolbox/toolbox-medicines.service'
import { UploadsService } from '../src/uploads/uploads.service'

const ALL_SCOPES = [
  'health-cycle:read',
  'household:summary:read',
  'menu:read',
  'menu:write',
  'recipe:read',
  'recipe:write',
  'shopping-list:read',
  'shopping-list:write',
  'orders:read',
  'reviews:read',
  'medicines:read',
  'work-task:notify',
]

function createClient(scopes: string[]): AuthenticatedOpenClient {
  return {
    keyId: 'key-1',
    householdId: 'hh-1',
    ownerUserId: 'user-1',
    keyPrefix: 'ck_live_aabbccddeeff',
    scopes,
  }
}

function createHarness() {
  const prisma = {
    dish: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    openApiCallLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  } as unknown as PrismaService

  const keyService = new OpenPlatformKeyService(prisma)
  const recordCallSpy = jest.spyOn(keyService, 'recordCall').mockResolvedValue()

  const adminMenuService = {
    listCategories: jest.fn().mockResolvedValue([]),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
    createDish: jest.fn(),
    updateDish: jest.fn(),
    deleteDish: jest.fn(),
  } as unknown as AdminMenuService

  const householdOverviewService = {
    getOverviewForHousehold: jest.fn().mockResolvedValue({ windowDays: 7 }),
  } as unknown as HouseholdOverviewService

  const recipesService = {
    computeTotalMinutes: jest.fn((prep?: number | null, cook?: number | null) =>
      prep == null && cook == null ? null : (prep ?? 0) + (cook ?? 0),
    ),
    getAdminDishRecipe: jest.fn(),
    getLatestAdjustReviewForDish: jest.fn().mockResolvedValue(null),
    upsertRecipeForDish: jest.fn(),
    deleteRecipeForDish: jest.fn(),
    getOrderCookingPackForHousehold: jest.fn(),
  } as unknown as RecipesService

  const shoppingListService = {
    listItemsForHousehold: jest
      .fn()
      .mockResolvedValue({ uncheckedCount: 0, checkedCount: 0, items: [] }),
    previewImportForHousehold: jest.fn(),
    importItemsForHousehold: jest
      .fn()
      .mockResolvedValue({ uncheckedCount: 1, checkedCount: 0, items: [] }),
    createManualItemForHousehold: jest.fn(),
    updateItemForHousehold: jest.fn(),
    deleteItemForHousehold: jest.fn().mockResolvedValue({ deleted: true }),
    clearCheckedForHousehold: jest
      .fn()
      .mockResolvedValue({ uncheckedCount: 0, checkedCount: 0, items: [] }),
  } as unknown as ShoppingListService

  const ordersService = {
    listOrdersForHousehold: jest.fn().mockResolvedValue([]),
  } as unknown as OrdersService

  const dishReviewsService = {
    getReviewSummaryForHousehold: jest.fn(),
    getReviewPageForHousehold: jest.fn(),
  } as unknown as DishReviewsService

  const healthCycleService = {
    getDailyBriefingForHousehold: jest.fn(),
  } as unknown as HealthCycleService

  const medicinesService = {
    getCalculatorForHousehold: jest.fn(),
  } as unknown as ToolboxMedicinesService

  const notificationsService = {
    publishWorkTaskCompletion: jest.fn().mockResolvedValue('queued'),
  } as unknown as NotificationsService

  const notificationPreferencesService = {
    getRuntimeSettings: jest.fn().mockResolvedValue({ workTaskEnabled: true }),
  } as unknown as NotificationPreferencesService

  const uploadsService = {
    getPublicUrl: jest.fn(
      (objectKey: string) => `https://assets.example.com/${objectKey}`,
    ),
    uploadHouseholdImageFromUrl: jest.fn(),
    uploadHouseholdImageFromBase64: jest.fn(),
  } as unknown as UploadsService

  const toolsService = new OpenPlatformMcpToolsService(
    prisma,
    keyService,
    adminMenuService,
    householdOverviewService,
    recipesService,
    shoppingListService,
    ordersService,
    dishReviewsService,
    healthCycleService,
    medicinesService,
    notificationsService,
    notificationPreferencesService,
    uploadsService,
  )

  const mcpService = new OpenPlatformMcpService(keyService, toolsService)
  const controller = new OpenPlatformMcpController(mcpService)

  return {
    prisma,
    keyService,
    recordCallSpy,
    adminMenuService,
    householdOverviewService,
    recipesService,
    shoppingListService,
    ordersService,
    dishReviewsService,
    healthCycleService,
    medicinesService,
    notificationsService,
    notificationPreferencesService,
    uploadsService,
    toolsService,
    mcpService,
    controller,
  }
}

describe('OpenPlatformMcpService & OpenPlatformMcpController', () => {
  it('handles initialize handshake, notifications/initialized (202), and ping', async () => {
    const { mcpService, recordCallSpy } = createHarness()
    const client = createClient(['menu:read'])

    const init = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    })

    expect(init.statusCode).toBe(200)
    expect(init.protocolVersion).toBe('2025-03-26')
    expect(init.body).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: expect.objectContaining({
        protocolVersion: '2025-03-26',
        capabilities: { tools: { listChanged: false } },
        serverInfo: expect.objectContaining({ name: 'couple-kitchen' }),
        instructions: expect.stringContaining('expectedVersion'),
      }),
    })
    expect(recordCallSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'MCP',
        path: '/api/v1/open/mcp#initialize',
        statusCode: 200,
      }),
    )

    const notif = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    })
    expect(notif.statusCode).toBe(202)
    expect(notif.body).toBeUndefined()

    const ping = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      id: 'p-1',
      method: 'ping',
    })
    expect(ping.statusCode).toBe(200)
    expect(ping.body).toEqual({ jsonrpc: '2.0', id: 'p-1', result: {} })
  })

  it('dynamically filters tools/list by API key scopes', async () => {
    const { mcpService } = createHarness()

    const menuOnly = await mcpService.handleHttpPayload(
      createClient(['menu:read']),
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    )
    const menuTools = (
      (menuOnly.body as { result: { tools: Array<{ name: string }> } }).result
        .tools
    ).map((t) => t.name)
    expect(menuTools).toEqual(['list_menu_categories', 'list_dishes'])

    const recipeOnly = await mcpService.handleHttpPayload(
      createClient(['recipe:read']),
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
    )
    const recipeTools = (
      (recipeOnly.body as { result: { tools: Array<{ name: string }> } }).result
        .tools
    ).map((t) => t.name)
    expect(recipeTools).toEqual(['get_dish_recipe'])

    const fullAccess = await mcpService.handleHttpPayload(
      createClient(ALL_SCOPES),
      { jsonrpc: '2.0', id: 4, method: 'tools/list' },
    )
    const allTools = (
      fullAccess.body as { result: { tools: Array<{ name: string }> } }
    ).result.tools
    expect(allTools).toHaveLength(26)
    expect(allTools.map((t) => t.name)).toContain('get_order_cooking_pack')
    expect(allTools.map((t) => t.name)).toContain('upload_image')
    expect(allTools.map((t) => t.name)).toContain('delete_menu_category')
    expect(allTools.map((t) => t.name)).toContain('delete_dish')
    expect(allTools.map((t) => t.name)).toContain('delete_dish_recipe')

    const recipeWriteOnly = await mcpService.handleHttpPayload(
      createClient(['recipe:write']),
      { jsonrpc: '2.0', id: 5, method: 'tools/list' },
    )
    const recipeWriteTools = (
      recipeWriteOnly.body as { result: { tools: Array<{ name: string }> } }
    ).result.tools.map((t) => t.name)
    expect(recipeWriteTools).toContain('upload_image')
    expect(recipeWriteTools).toContain('upsert_dish_recipe')
    expect(recipeWriteTools).toContain('delete_dish_recipe')
  })

  it('rejects unauthorized tool invocation and records 403 audit log', async () => {
    const { mcpService, recordCallSpy } = createHarness()
    const client = createClient(['menu:read'])

    const res = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'upsert_dish_recipe',
        arguments: {
          dishId: 'dish-1',
          ingredients: [{ name: '鸡蛋' }],
          steps: [],
        },
      },
    })

    expect(res.statusCode).toBe(200)
    const result = (
      res.body as {
        result: { isError: boolean; structuredContent: { error: string } }
      }
    ).result
    expect(result.isError).toBe(true)
    expect(result.structuredContent.error).toBe('INSUFFICIENT_SCOPE')
    expect(recordCallSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/api/v1/open/mcp#upsert_dish_recipe',
        statusCode: 403,
      }),
    )
  })

  it('allows archiving in update_dish while still stripping raw external imageUrl', async () => {
    const { mcpService, adminMenuService } = createHarness()
    ;(adminMenuService.updateDish as jest.Mock).mockResolvedValue({
      id: 'dish-1',
      name: '新红烧排骨',
      archivedAt: '2026-12-06T00:00:00.000Z',
    })

    const res = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'update_dish',
          arguments: {
            dishId: 'dish-1',
            name: '新红烧排骨',
            archived: true,
            imageUrl: 'https://evil.example/a.png',
          },
        },
      },
    )

    expect(res.statusCode).toBe(200)
    expect(adminMenuService.updateDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-1',
      expect.objectContaining({
        name: '新红烧排骨',
        archived: true,
      }),
    )
    expect(adminMenuService.updateDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-1',
      expect.not.objectContaining({
        imageUrl: 'https://evil.example/a.png',
      }),
    )
  })

  it('surfaces recipe optimistic lock conflicts cleanly as MCP tool errors', async () => {
    const { mcpService, recipesService, recordCallSpy } = createHarness()
    ;(recipesService.upsertRecipeForDish as jest.Mock).mockRejectedValue(
      new ConflictException({
        message: '菜谱已被其他成员更新，请刷新后再保存',
        code: 'RECIPE_VERSION_CONFLICT',
        currentVersion: 3,
      }),
    )

    const res = await mcpService.handleHttpPayload(
      createClient(['recipe:write']),
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: {
          name: 'upsert_dish_recipe',
          arguments: {
            dishId: 'dish-1',
            expectedVersion: 1,
            ingredients: [{ name: '排骨', quantity: 500, unit: '克' }],
            steps: [
              {
                instruction: '冷水下锅焯水',
                imageUrl: 'https://evil.example/step.png',
              },
            ],
          },
        },
      },
    )

    expect(recipesService.upsertRecipeForDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-1',
      'user-1',
      expect.objectContaining({
        steps: [
          expect.not.objectContaining({
            imageUrl: 'https://evil.example/step.png',
          }),
        ],
      }),
    )

    const result = (
      res.body as {
        result: {
          isError: boolean
          structuredContent: {
            error: string
            currentVersion: number
            hint: string
          }
        }
      }
    ).result
    expect(result.isError).toBe(true)
    expect(result.structuredContent).toEqual(
      expect.objectContaining({
        error: 'RECIPE_VERSION_CONFLICT',
        currentVersion: 3,
        hint: expect.stringContaining('get_dish_recipe'),
      }),
    )
    expect(recordCallSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/api/v1/open/mcp#upsert_dish_recipe',
        statusCode: 409,
      }),
    )
  })

  it('searches dishes by ingredient name in list_dishes and handles shopping list writes', async () => {
    const { mcpService, prisma, shoppingListService } = createHarness()
    ;(prisma.dish.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'dish-1',
        categoryId: 'cat-1',
        name: '红烧排骨',
        description: '软烂入味',
        tags: ['下饭'],
        imageUrl: '',
        sortOrder: 1,
        isActive: true,
        archivedAt: null,
        category: { id: 'cat-1', name: '热菜' },
        recipe: {
          version: 1,
          prepMinutes: 15,
          cookMinutes: 40,
          ingredients: [{ name: '猪肋排' }, { name: '冰糖' }],
        },
      },
    ])

    const dishRes = await mcpService.handleHttpPayload(
      createClient(['menu:read']),
      {
        jsonrpc: '2.0',
        id: 20,
        method: 'tools/call',
        params: {
          name: 'list_dishes',
          arguments: { keyword: '肋排', hasRecipe: true },
        },
      },
    )
    const dishPayload = (
      dishRes.body as {
        result: {
          isError: boolean
          structuredContent: { total: number; items: Array<{ id: string }> }
        }
      }
    ).result
    expect(dishPayload.isError).toBe(false)
    expect(dishPayload.structuredContent.total).toBe(1)
    expect(dishPayload.structuredContent.items[0].id).toBe('dish-1')

    const importRes = await mcpService.handleHttpPayload(
      createClient(['shopping-list:write']),
      {
        jsonrpc: '2.0',
        id: 21,
        method: 'tools/call',
        params: {
          name: 'import_shopping_list_items',
          arguments: {
            items: [
              {
                name: '猪肋排',
                category: 'meat_egg',
                quantity: 500,
                unit: '克',
              },
            ],
          },
        },
      },
    )
    expect(
      (importRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(shoppingListService.importItemsForHousehold).toHaveBeenCalledWith(
      'hh-1',
      expect.objectContaining({
        items: [expect.objectContaining({ name: '猪肋排', quantity: 500 })],
      }),
    )
  })

  it('returns standard JSON-RPC errors and 405 on GET/DELETE', async () => {
    const { mcpService, controller } = createHarness()
    const client = createClient(ALL_SCOPES)

    const emptyBatch = await mcpService.handleHttpPayload(client, [])
    expect(emptyBatch.statusCode).toBe(400)
    expect(
      (emptyBatch.body as { error: { code: number } }).error.code,
    ).toBe(JSON_RPC_ERROR_CODE.INVALID_REQUEST)

    const unknownMethod = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      id: 30,
      method: 'resources/list',
    })
    expect(
      (unknownMethod.body as { error: { code: number } }).error.code,
    ).toBe(JSON_RPC_ERROR_CODE.METHOD_NOT_FOUND)

    const unknownTool = await mcpService.handleHttpPayload(client, {
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: { name: 'delete_all_dishes', arguments: {} },
    })
    expect(
      (unknownTool.body as { error: { code: number } }).error.code,
    ).toBe(JSON_RPC_ERROR_CODE.INVALID_PARAMS)

    const headers: Record<string, string> = {}
    let statusCode = 0
    const mockRes = {
      setHeader: (name: string, value: string) => {
        headers[name] = value
      },
      status: (code: number) => {
        statusCode = code
        return mockRes
      },
      type: () => mockRes,
      json: jest.fn(),
      end: jest.fn(),
    }

    controller.handleGet(mockRes)
    expect(statusCode).toBe(405)
    expect(headers.Allow).toBe('POST')

    statusCode = 0
    controller.handleDelete(mockRes)
    expect(statusCode).toBe(405)
  })

  it('supports upload_image via remote URL or Base64 with per-purpose scope checks', async () => {
    const { mcpService, uploadsService } = createHarness()
    ;(uploadsService.uploadHouseholdImageFromUrl as jest.Mock).mockResolvedValue({
      id: 'up-1',
      bucket: 'couple-meal',
      objectKey: 'households/hh-1/dish-images/2026-12/dish.jpg',
      url: 'https://assets.example.com/households/hh-1/dish-images/2026-12/dish.jpg',
      contentType: 'image/jpeg',
      size: 2048,
      createdAt: '2026-12-06T00:00:00.000Z',
    })
    ;(uploadsService.uploadHouseholdImageFromBase64 as jest.Mock).mockResolvedValue({
      id: 'up-2',
      bucket: 'couple-meal',
      objectKey: 'households/hh-1/recipe-steps/2026-12/step.png',
      url: 'https://assets.example.com/households/hh-1/recipe-steps/2026-12/step.png',
      contentType: 'image/png',
      size: 1024,
      createdAt: '2026-12-06T00:00:00.000Z',
    })

    // 1. 远程链接转存菜品图（menu:write）
    const urlRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 40,
        method: 'tools/call',
        params: {
          name: 'upload_image',
          arguments: {
            purpose: 'dish',
            imageUrl: 'https://cdn.example.com/pork.jpg',
          },
        },
      },
    )
    expect(
      (urlRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(uploadsService.uploadHouseholdImageFromUrl).toHaveBeenCalledWith({
      householdId: 'hh-1',
      ownerUserId: 'user-1',
      purpose: 'dish',
      imageUrl: 'https://cdn.example.com/pork.jpg',
      filename: undefined,
    })

    // 2. 只有 menu:write 时尝试上传 recipe_step 应返回 INSUFFICIENT_SCOPE
    const forbiddenRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 41,
        method: 'tools/call',
        params: {
          name: 'upload_image',
          arguments: {
            purpose: 'recipe_step',
            base64Data: 'AAAA',
          },
        },
      },
    )
    const forbiddenResult = (
      forbiddenRes.body as {
        result: { isError: boolean; structuredContent: { error: string } }
      }
    ).result
    expect(forbiddenResult.isError).toBe(true)
    expect(forbiddenResult.structuredContent.error).toBe('INSUFFICIENT_SCOPE')

    // 3. Base64 上传菜谱步骤图（recipe:write）
    const b64Res = await mcpService.handleHttpPayload(
      createClient(['recipe:write']),
      {
        jsonrpc: '2.0',
        id: 42,
        method: 'tools/call',
        params: {
          name: 'upload_image',
          arguments: {
            purpose: 'recipe_step',
            base64Data: 'data:image/png;base64,iVBORw0KGgo=',
            filename: 'step1.png',
          },
        },
      },
    )
    expect(
      (b64Res.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(uploadsService.uploadHouseholdImageFromBase64).toHaveBeenCalledWith({
      householdId: 'hh-1',
      ownerUserId: 'user-1',
      purpose: 'recipe_step',
      base64Data: 'data:image/png;base64,iVBORw0KGgo=',
      filename: 'step1.png',
      mimeType: undefined,
    })

    // 4. 同时提供 imageUrl 和 base64Data 应报错
    const bothRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 43,
        method: 'tools/call',
        params: {
          name: 'upload_image',
          arguments: {
            imageUrl: 'https://cdn.example.com/a.jpg',
            base64Data: 'AAAA',
          },
        },
      },
    )
    expect(
      (bothRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(true)
  })

  it('binds household imageObjectKeys in create_dish, update_dish, and upsert_dish_recipe while still blocking raw external URLs', async () => {
    const { mcpService, adminMenuService, recipesService } = createHarness()
    ;(adminMenuService.createDish as jest.Mock).mockResolvedValue({ id: 'dish-2' })
    ;(adminMenuService.updateDish as jest.Mock).mockResolvedValue({ id: 'dish-2' })
    ;(recipesService.upsertRecipeForDish as jest.Mock).mockResolvedValue({
      id: 'rec-1',
      version: 2,
    })

    const dishKey1 = 'households/hh-1/dish-images/2026-12/a.jpg'
    const dishKey2 = 'households/hh-1/dish-images/2026-12/b.jpg'
    const stepKey = 'households/hh-1/recipe-steps/2026-12/s1.png'

    const createRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 50,
        method: 'tools/call',
        params: {
          name: 'create_dish',
          arguments: {
            categoryId: 'cat-1',
            name: '糖醋排骨',
            imageObjectKeys: [dishKey1, dishKey2],
          },
        },
      },
    )
    expect(
      (createRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(adminMenuService.createDish).toHaveBeenCalledWith(
      'hh-1',
      expect.objectContaining({
        images: [
          {
            imageUrl: `https://assets.example.com/${dishKey1}`,
            imageObjectKey: dishKey1,
          },
          {
            imageUrl: `https://assets.example.com/${dishKey2}`,
            imageObjectKey: dishKey2,
          },
        ],
      }),
    )

    // 传 [] 清空菜品图
    const clearRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 51,
        method: 'tools/call',
        params: {
          name: 'update_dish',
          arguments: {
            dishId: 'dish-2',
            imageObjectKeys: [],
          },
        },
      },
    )
    expect(
      (clearRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(adminMenuService.updateDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-2',
      expect.objectContaining({ images: [] }),
    )

    // 菜谱步骤绑定 imageObjectKey 且屏蔽外部 imageUrl
    const recipeRes = await mcpService.handleHttpPayload(
      createClient(['recipe:write']),
      {
        jsonrpc: '2.0',
        id: 52,
        method: 'tools/call',
        params: {
          name: 'upsert_dish_recipe',
          arguments: {
            dishId: 'dish-2',
            expectedVersion: 1,
            ingredients: [{ name: '排骨' }],
            steps: [
              {
                instruction: '小火慢炖收汁',
                imageObjectKey: stepKey,
                imageUrl: 'https://evil.example/external.png',
              },
            ],
          },
        },
      },
    )
    expect(
      (recipeRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(recipesService.upsertRecipeForDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-2',
      'user-1',
      expect.objectContaining({
        steps: [
          expect.objectContaining({
            instruction: '小火慢炖收汁',
            imageObjectKey: stepKey,
          }),
        ],
      }),
    )
    expect(recipesService.upsertRecipeForDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-2',
      'user-1',
      expect.objectContaining({
        steps: [
          expect.not.objectContaining({
            imageUrl: 'https://evil.example/external.png',
          }),
        ],
      }),
    )
  })

  it('supports delete_menu_category, delete_dish, category archive/restore, and delete_dish_recipe', async () => {
    const { mcpService, adminMenuService, recipesService } = createHarness()
    ;(adminMenuService.updateCategory as jest.Mock).mockResolvedValue({
      id: 'cat-1',
      name: '热菜',
      sortOrder: 1,
      archivedAt: null,
    })
    ;(adminMenuService.deleteCategory as jest.Mock).mockResolvedValue({
      deleted: true,
      archived: false,
      categoryId: 'cat-1',
    })
    ;(adminMenuService.deleteDish as jest.Mock).mockResolvedValue({
      deleted: false,
      archived: true,
      dishId: 'dish-1',
    })
    ;(recipesService.deleteRecipeForDish as jest.Mock).mockResolvedValue({
      deleted: true,
    })

    const restoreCatRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 60,
        method: 'tools/call',
        params: {
          name: 'update_menu_category',
          arguments: { categoryId: 'cat-1', archived: false },
        },
      },
    )
    expect(
      (restoreCatRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(adminMenuService.updateCategory).toHaveBeenCalledWith(
      'hh-1',
      'cat-1',
      expect.objectContaining({ archived: false }),
    )

    const delCatRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 61,
        method: 'tools/call',
        params: {
          name: 'delete_menu_category',
          arguments: { categoryId: 'cat-1', permanent: true },
        },
      },
    )
    expect(
      (delCatRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(adminMenuService.deleteCategory).toHaveBeenCalledWith(
      'hh-1',
      'cat-1',
      true,
    )

    const delDishRes = await mcpService.handleHttpPayload(
      createClient(['menu:write']),
      {
        jsonrpc: '2.0',
        id: 62,
        method: 'tools/call',
        params: {
          name: 'delete_dish',
          arguments: { dishId: 'dish-1' },
        },
      },
    )
    expect(
      (delDishRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(adminMenuService.deleteDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-1',
      false,
    )

    const delRecipeRes = await mcpService.handleHttpPayload(
      createClient(['recipe:write']),
      {
        jsonrpc: '2.0',
        id: 63,
        method: 'tools/call',
        params: {
          name: 'delete_dish_recipe',
          arguments: { dishId: 'dish-1' },
        },
      },
    )
    expect(
      (delRecipeRes.body as { result: { isError: boolean } }).result.isError,
    ).toBe(false)
    expect(recipesService.deleteRecipeForDish).toHaveBeenCalledWith(
      'hh-1',
      'dish-1',
    )
  })
})
