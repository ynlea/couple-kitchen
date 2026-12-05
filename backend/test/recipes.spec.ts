import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common'
import { DishReviewRating, IngredientCategory, Prisma, RecipeDifficulty } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { RecipesService } from '../src/recipes/recipes.service'
import { UploadsService } from '../src/uploads/uploads.service'

describe('RecipesService', () => {
  it('rejects saving a recipe with neither ingredients nor steps', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1', name: '番茄炒蛋' }),
      },
      $transaction: jest.fn(),
    } as unknown as PrismaService

    const service = createService(prisma)

    await expect(
      service.upsertRecipeForDish('household-1', 'dish-1', 'user-1', {
        ingredients: [],
        steps: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('rejects non-http source URLs and foreign step image objects', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1', name: '番茄炒蛋' }),
      },
      $transaction: jest.fn(),
    } as unknown as PrismaService

    const service = createService(prisma, {
      findScopedObject: jest.fn().mockResolvedValue(null),
    })

    await expect(
      service.upsertRecipeForDish('household-1', 'dish-1', 'user-1', {
        sourceUrl: 'javascript:alert(1)',
        ingredients: [{ name: '鸡蛋', quantity: 3, unit: '个' }],
        steps: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException)

    await expect(
      service.upsertRecipeForDish('household-1', 'dish-1', 'user-1', {
        ingredients: [],
        steps: [
          {
            instruction: '打散鸡蛋',
            imageObjectKey: 'households/other/dish-images/step.jpg',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('creates a recipe atomically on version 1 and returns computed totalMinutes', async () => {
    const now = new Date('2026-12-05T10:00:00.000Z')
    const tx = {
      dishRecipe: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'recipe-1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'recipe-1',
          dishId: 'dish-1',
          householdId: 'household-1',
          version: 1,
          servings: 2,
          prepMinutes: 5,
          cookMinutes: 10,
          difficulty: RecipeDifficulty.easy,
          sourceName: '家常做法',
          sourceUrl: 'https://example.com/tomato-egg',
          notes: '少放一点糖提鲜',
          updatedByUserId: 'user-1',
          createdAt: now,
          updatedAt: now,
          ingredients: [
            {
              id: 'ing-1',
              recipeId: 'recipe-1',
              groupName: '主料',
              name: '鸡蛋',
              quantity: new Prisma.Decimal('3.00'),
              unit: '个',
              quantityText: null,
              prepNote: '打散',
              category: IngredientCategory.meat_egg,
              isOptional: false,
              sortOrder: 0,
            },
          ],
          steps: [
            {
              id: 'step-1',
              recipeId: 'recipe-1',
              sectionName: '炒制',
              instruction: '热锅倒油滑炒鸡蛋 30 秒盛出',
              imageUrl: 'https://assets.example/households/household-1/dish-images/step.jpg',
              imageObjectKey: 'households/household-1/dish-images/step.jpg',
              tip: '火不要太大',
              durationSeconds: 30,
              sortOrder: 0,
            },
          ],
        }),
      },
      dishRecipeIngredient: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      dishRecipeStep: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    }

    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1', name: '番茄炒蛋' }),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService

    const service = createService(prisma)

    const result = await service.upsertRecipeForDish(
      'household-1',
      'dish-1',
      'user-1',
      {
        expectedVersion: 0,
        servings: 2,
        prepMinutes: 5,
        cookMinutes: 10,
        difficulty: RecipeDifficulty.easy,
        sourceName: '家常做法',
        sourceUrl: 'https://example.com/tomato-egg',
        notes: '少放一点糖提鲜',
        ingredients: [
          {
            groupName: '主料',
            name: ' 鸡蛋 ',
            quantity: 3,
            unit: '个',
            prepNote: '打散',
            category: IngredientCategory.meat_egg,
          },
        ],
        steps: [
          {
            sectionName: '炒制',
            instruction: '热锅倒油滑炒鸡蛋 30 秒盛出',
            imageObjectKey: 'households/household-1/dish-images/step.jpg',
            tip: '火不要太大',
            durationSeconds: 30,
          },
        ],
      },
    )

    expect(result.version).toBe(1)
    expect(result.totalMinutes).toBe(15)
    expect(result.ingredients[0].quantity).toBe(3)
    expect(result.steps[0].durationSeconds).toBe(30)
    expect(tx.dishRecipeIngredient.createMany).toHaveBeenCalledTimes(1)
    expect(tx.dishRecipeStep.createMany).toHaveBeenCalledTimes(1)
  })

  it('rejects stale expectedVersion with 409 ConflictException', async () => {
    const updatedAt = new Date('2026-12-05T11:00:00.000Z')
    const tx = {
      dishRecipe: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'recipe-1',
          version: 3,
          updatedAt,
        }),
      },
    }
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dish-1', name: '番茄炒蛋' }),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService

    const service = createService(prisma)

    await expect(
      service.upsertRecipeForDish('household-1', 'dish-1', 'user-1', {
        expectedVersion: 2,
        ingredients: [{ name: '鸡蛋', quantity: 2, unit: '个' }],
        steps: [],
      }),
    ).rejects.toBeInstanceOf(ConflictException)
  })

  it('builds order cooking pack with recipes and latest adjust review per dish', async () => {
    const now = new Date('2026-12-05T12:00:00.000Z')
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          mealLabel: '今晚晚餐',
          status: 'cooking',
          note: '少辣',
          items: [
            {
              id: 'item-1',
              dishId: 'dish-1',
              dishNameSnapshot: '番茄炒蛋',
              dishImageSnapshot: null,
              quantity: 2,
              dish: {
                id: 'dish-1',
                name: '番茄炒蛋',
                description: '酸甜下饭',
                imageUrl: 'https://example.com/1.jpg',
                tags: ['快手'],
                recipe: {
                  id: 'recipe-1',
                  dishId: 'dish-1',
                  householdId: 'household-1',
                  version: 2,
                  servings: 2,
                  prepMinutes: 5,
                  cookMinutes: 8,
                  difficulty: RecipeDifficulty.easy,
                  sourceName: null,
                  sourceUrl: null,
                  notes: null,
                  createdAt: now,
                  updatedAt: now,
                  ingredients: [],
                  steps: [],
                },
              },
            },
            {
              id: 'item-2',
              dishId: 'dish-2',
              dishNameSnapshot: '拍黄瓜',
              dishImageSnapshot: null,
              quantity: 1,
              dish: {
                id: 'dish-2',
                name: '拍黄瓜',
                description: '清爽开胃',
                imageUrl: null,
                tags: [],
                recipe: null,
              },
            },
          ],
        }),
      },
      dishReview: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rev-1',
            dishId: 'dish-1',
            orderId: 'order-0',
            rating: DishReviewRating.adjust,
            note: '下次少放半勺盐',
            updatedAt: now,
          },
        ]),
      },
    } as unknown as PrismaService

    const service = createService(prisma)
    const pack = await service.getOrderCookingPack('user-1', 'order-1')

    expect(pack.orderId).toBe('order-1')
    expect(pack.items).toHaveLength(2)
    expect(pack.items[0].recipe?.totalMinutes).toBe(13)
    expect(pack.items[0].latestAdjustReview?.note).toBe('下次少放半勺盐')
    expect(pack.items[1].recipe).toBeNull()
    expect(pack.items[1].latestAdjustReview).toBeNull()
  })

  it('throws NotFoundException when order cooking pack is missing', async () => {
    const prisma = {
      order: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService

    const service = createService(prisma)
    await expect(
      service.getOrderCookingPack('user-1', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException)
  })
})

function createService(
  prisma: PrismaService,
  uploadsOverrides: Partial<UploadsService> = {},
) {
  const sessionService = {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner',
    }),
  } as unknown as CurrentSessionService

  const uploadsService = {
    findScopedObject: jest.fn().mockResolvedValue({ id: 'obj-1' }),
    getPublicUrl: jest.fn((key: string) => `https://assets.example/${key}`),
    ...uploadsOverrides,
  } as unknown as UploadsService

  return new RecipesService(prisma, sessionService, uploadsService)
}
