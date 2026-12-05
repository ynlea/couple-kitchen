import { BadRequestException } from '@nestjs/common'
import { IngredientCategory, Prisma } from '@prisma/client'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { ShoppingListService } from '../src/shopping-list/shopping-list.service'

describe('ShoppingListService', () => {
  it('previews order ingredients, merges same name+unit, unchecks seasonings, and notes dishes without recipes', async () => {
    const prisma = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'order-1',
          mealLabel: '周末晚餐',
          items: [
            {
              dishId: 'dish-1',
              dishNameSnapshot: '番茄炒蛋',
              quantity: 2,
              dish: {
                name: '番茄炒蛋',
                recipe: {
                  servings: 2,
                  ingredients: [
                    {
                      name: '鸡蛋',
                      quantity: new Prisma.Decimal('2.00'),
                      unit: '个',
                      quantityText: null,
                      prepNote: '打散',
                      category: IngredientCategory.meat_egg,
                      isOptional: false,
                    },
                    {
                      name: '食盐',
                      quantity: null,
                      unit: null,
                      quantityText: '适量',
                      prepNote: null,
                      category: IngredientCategory.seasoning,
                      isOptional: false,
                    },
                  ],
                },
              },
            },
            {
              dishId: 'dish-2',
              dishNameSnapshot: '紫菜蛋花汤',
              quantity: 1,
              dish: {
                name: '紫菜蛋花汤',
                recipe: {
                  servings: 2,
                  ingredients: [
                    {
                      name: '鸡蛋',
                      quantity: new Prisma.Decimal('1.00'),
                      unit: '个',
                      quantityText: null,
                      prepNote: null,
                      category: IngredientCategory.meat_egg,
                      isOptional: false,
                    },
                  ],
                },
              },
            },
            {
              dishId: 'dish-3',
              dishNameSnapshot: '拍黄瓜',
              quantity: 1,
              dish: {
                name: '拍黄瓜',
                recipe: null,
              },
            },
          ],
        }),
      },
      shoppingListItem: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService

    const service = createService(prisma)
    const preview = await service.previewImport('user-1', {
      orderId: 'order-1',
    })

    expect(preview.alreadyImportedOrder).toBe(false)
    expect(preview.dishesWithoutRecipe).toEqual(['拍黄瓜'])
    expect(preview.items).toHaveLength(2)

    const egg = preview.items.find((item) => item.name === '鸡蛋')
    const salt = preview.items.find((item) => item.name === '食盐')

    expect(egg?.quantity).toBe(5) // 2*2 + 1*1
    expect(egg?.defaultSelected).toBe(true)
    expect(egg?.sourceEntries).toHaveLength(2)
    expect(salt?.defaultSelected).toBe(false)
  })

  it('merges imported items with matching unchecked items and keeps different units separate', async () => {
    const now = new Date('2026-12-05T13:00:00.000Z')
    const existingEgg = {
      id: 'sl-1',
      householdId: 'household-1',
      name: '鸡蛋',
      category: IngredientCategory.meat_egg,
      quantity: new Prisma.Decimal('2.00'),
      unit: '个',
      quantityText: null,
      note: null,
      isChecked: false,
      checkedAt: null,
      checkedByUserId: null,
      isManual: false,
      sourceEntries: [
        {
          orderId: 'order-0',
          dishId: 'dish-0',
          dishName: '蒸蛋',
          quantity: 2,
          unit: '个',
          quantityText: null,
        },
      ],
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    }

    const tx = {
      shoppingListItem: {
        findMany: jest.fn().mockResolvedValue([existingEgg]),
        update: jest.fn().mockImplementation(async ({ data }) => ({
          ...existingEgg,
          ...data,
        })),
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'sl-2',
          checkedAt: null,
          checkedByUserId: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        })),
      },
    }

    const prisma = {
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) => cb(tx)),
      shoppingListItem: {
        findMany: jest.fn().mockResolvedValue([
          {
            ...existingEgg,
            quantity: new Prisma.Decimal('5.00'),
          },
        ]),
      },
    } as unknown as PrismaService

    const service = createService(prisma)
    const result = await service.importItems('user-1', {
      items: [
        {
          name: '鸡蛋',
          category: IngredientCategory.meat_egg,
          quantity: 3,
          unit: '个',
          sourceEntries: [
            {
              orderId: 'order-1',
              dishId: 'dish-1',
              dishName: '番茄炒蛋',
              quantity: 3,
              unit: '个',
            },
          ],
        },
        {
          name: '鸡蛋',
          category: IngredientCategory.meat_egg,
          quantity: 100,
          unit: '克',
        },
      ],
    })

    expect(tx.shoppingListItem.update).toHaveBeenCalledTimes(1)
    expect(tx.shoppingListItem.create).toHaveBeenCalledTimes(1)
    expect(result.uncheckedCount).toBe(1)
  })

  it('rejects preview without orderId or dishId', async () => {
    const service = createService({} as PrismaService)
    await expect(service.previewImport('user-1', {})).rejects.toBeInstanceOf(
      BadRequestException,
    )
  })
})

function createService(prisma: PrismaService) {
  const sessionService = {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner',
    }),
  } as unknown as CurrentSessionService

  return new ShoppingListService(prisma, sessionService)
}
