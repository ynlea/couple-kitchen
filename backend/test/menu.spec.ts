import { GoneException, NotFoundException } from '@nestjs/common'
import { CurrentSessionService } from '../src/auth/current-session.service'
import { JwtTokenService } from '../src/auth/jwt-token.service'
import { MenuService } from '../src/menu/menu.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { RecipesService } from '../src/recipes/recipes.service'

describe('MenuService', () => {
  it('rejects users without a household', async () => {
    const service = new MenuService(
      {} as PrismaService,
      {
        getCurrentMembershipForUserId: jest.fn().mockResolvedValue(null),
      } as unknown as CurrentSessionService,
      createRecipesService(),
      new JwtTokenService(),
    )

    await expect(service.listCategories('user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('returns only non-empty household categories with active non-archived dishes', async () => {
    const prisma = {
      dishCategory: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'empty-cat',
            name: 'Empty',
            dishes: [],
          },
          {
            id: 'today',
            name: 'Today',
            dishes: [
              {
                id: 'tomato-eggs',
                name: 'Tomato Eggs',
                description: 'Soft eggs with tomato.',
                imageUrl: 'https://example.com/tomato.jpg',
                tags: ['quick'],
                recipe: {
                  id: 'recipe-1',
                  prepMinutes: 5,
                  cookMinutes: 10,
                  ingredients: [{ name: '鸡蛋' }, { name: '番茄' }],
                },
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaService
    const service = new MenuService(
      prisma,
      {
        getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
          householdId: 'household-1',
          role: 'owner',
        }),
      } as unknown as CurrentSessionService,
      createRecipesService(),
      new JwtTokenService(),
    )

    const result = await service.listCategories('user-1')

    expect(result).toEqual([
      {
        id: 'today',
        name: 'Today',
        dishes: [
          {
            id: 'tomato-eggs',
            name: 'Tomato Eggs',
            description: 'Soft eggs with tomato.',
            imageUrl: 'https://example.com/tomato.jpg',
            tags: ['quick'],
            hasRecipe: true,
            totalMinutes: 15,
            ingredientNames: ['鸡蛋', '番茄'],
          },
        ],
      },
    ])
    expect(prisma.dishCategory.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        archivedAt: null,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        dishes: {
          where: {
            isActive: true,
            archivedAt: null,
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            recipe: {
              select: {
                id: true,
                prepMinutes: true,
                cookMinutes: true,
                ingredients: {
                  orderBy: { sortOrder: 'asc' },
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    })
  })

  it('returns an ordered gallery for an accessible household dish', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'dish-1',
          name: 'Tomato Eggs',
          description: 'Soft eggs with tomato.',
          imageUrl: 'https://example.com/cover.jpg',
          tags: ['quick'],
          images: [
            {
              id: 'image-1',
              imageUrl: 'https://example.com/cover.jpg',
              sortOrder: 0,
            },
            {
              id: 'image-2',
              imageUrl: 'https://example.com/detail.jpg',
              sortOrder: 1,
            },
          ],
          recipe: null,
        }),
      },
    } as unknown as PrismaService
    const service = new MenuService(
      prisma,
      createSessionService(),
      createRecipesService(),
      new JwtTokenService(),
    )

    const result = await service.getDishDetail('user-1', 'dish-1')

    expect(result.images).toEqual([
      {
        id: 'image-1',
        imageUrl: 'https://example.com/cover.jpg',
        sortOrder: 0,
      },
      {
        id: 'image-2',
        imageUrl: 'https://example.com/detail.jpg',
        sortOrder: 1,
      },
    ])
    expect(result.hasRecipe).toBe(false)
    expect(result.recipe).toBeNull()
    expect(result.latestAdjustReview).toBeNull()
    expect(prisma.dish.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'dish-1',
        isActive: true,
        archivedAt: null,
        category: {
          householdId: 'household-1',
          archivedAt: null,
        },
      },
      include: {
        images: {
          orderBy: {
            sortOrder: 'asc',
          },
        },
        recipe: {
          include: {
            ingredients: { orderBy: { sortOrder: 'asc' } },
            steps: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    })
  })

  it('hides missing, inactive, archived, and cross-household dish details', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService
    const service = new MenuService(
      prisma,
      createSessionService(),
      createRecipesService(),
      new JwtTokenService(),
    )

    await expect(
      service.getDishDetail('user-1', 'unavailable-dish'),
    ).rejects.toBeInstanceOf(NotFoundException)
  })

  it('creates a recipe share token and serves public read-only preview without private review notes', async () => {
    const jwtTokenService = new JwtTokenService()
    const recipesService = createRecipesService()
    ;(recipesService.toRecipeResponse as jest.Mock).mockReturnValue({
      id: 'recipe-1',
      dishId: 'dish-1',
      version: 2,
      servings: 2,
      prepMinutes: 5,
      cookMinutes: 10,
      totalMinutes: 15,
      difficulty: 'easy',
      sourceName: null,
      sourceUrl: null,
      notes: '少盐少油',
      ingredients: [
        {
          id: 'ing-1',
          groupName: '主料',
          name: '番茄',
          quantity: 2,
          unit: '个',
          quantityText: null,
          prepNote: null,
          category: 'produce',
          isOptional: false,
          sortOrder: 0,
        },
      ],
      steps: [
        {
          id: 'step-1',
          sectionName: null,
          instruction: '热锅滑炒',
          imageUrl: 'https://example.com/step-1.jpg',
          imageObjectKey: 'households/household-1/step-1.jpg',
          tip: null,
          durationSeconds: 30,
          sortOrder: 0,
        },
      ],
      createdAt: '2026-12-06T00:00:00.000Z',
      updatedAt: '2026-12-06T00:00:00.000Z',
    })

    const prisma = {
      dish: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'dish-1',
            recipe: { id: 'recipe-1' },
          })
          .mockResolvedValueOnce({
            id: 'dish-1',
            name: '番茄炒蛋',
            description: '酸甜开胃',
            imageUrl: 'https://example.com/cover.jpg',
            tags: ['家常'],
            images: [
              {
                id: 'img-1',
                imageUrl: 'https://example.com/cover.jpg',
                sortOrder: 0,
              },
            ],
            recipe: { id: 'recipe-1', ingredients: [], steps: [] },
          }),
      },
    } as unknown as PrismaService

    const service = new MenuService(
      prisma,
      createSessionService(),
      recipesService,
      jwtTokenService,
    )

    const share = await service.createDishRecipeShare('user-1', 'dish-1')
    expect(share.shareToken.split('.')).toHaveLength(3)
    expect(new Date(share.expiresAt).getTime()).toBeGreaterThan(Date.now())
    // Share tokens must never be accepted as user access tokens.
    expect(() => jwtTokenService.verifyAccessToken(share.shareToken)).toThrow()

    const preview = await service.getSharedDishRecipe(share.shareToken)
    expect(preview.id).toBe('dish-1')
    expect(preview.name).toBe('番茄炒蛋')
    expect(preview.latestAdjustReview).toBeNull()
    expect(preview.viewerScope).toBe('preview')
    expect(preview.expiresAt).toBe(share.expiresAt)
    expect(recipesService.getLatestAdjustReviewForDish).not.toHaveBeenCalled()
  })

  it('upgrades shared recipe viewerScope to household for same-household members while isolating other households', async () => {
    const jwtTokenService = new JwtTokenService()
    const recipesService = createRecipesService()
    ;(recipesService.toRecipeResponse as jest.Mock).mockReturnValue({
      id: 'recipe-1',
      dishId: 'dish-1',
      version: 1,
      servings: 2,
      prepMinutes: 5,
      cookMinutes: 10,
      totalMinutes: 15,
      difficulty: 'easy',
      sourceName: null,
      sourceUrl: null,
      notes: null,
      ingredients: [],
      steps: [],
      createdAt: '2026-12-06T00:00:00.000Z',
      updatedAt: '2026-12-06T00:00:00.000Z',
    })
    ;(recipesService.getLatestAdjustReviewForDish as jest.Mock).mockResolvedValue({
      reviewId: 'rev-1',
      note: '下次少放点盐',
      createdAt: '2026-12-05T12:00:00.000Z',
    })

    const dishRecord = {
      id: 'dish-1',
      name: '番茄炒蛋',
      description: '酸甜开胃',
      imageUrl: 'https://example.com/cover.jpg',
      tags: ['家常'],
      images: [],
      recipe: { id: 'recipe-1', ingredients: [], steps: [] },
    }
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue(dishRecord),
      },
    } as unknown as PrismaService
    const sessionService = {
      getCurrentMembershipForUserId: jest.fn((userId: string) =>
        Promise.resolve(
          userId === 'partner-1'
            ? { householdId: 'household-1', role: 'member' }
            : { householdId: 'household-2', role: 'owner' },
        ),
      ),
    } as unknown as CurrentSessionService

    const service = new MenuService(
      prisma,
      sessionService,
      recipesService,
      jwtTokenService,
    )
    const shareToken = jwtTokenService.signRecipeShareToken({
      dishId: 'dish-1',
      householdId: 'household-1',
    }).token
    const partnerAccessToken = jwtTokenService.signAccessToken({
      sub: 'partner-1',
      openid: 'openid-partner',
    })
    const outsiderAccessToken = jwtTokenService.signAccessToken({
      sub: 'outsider-1',
      openid: 'openid-outsider',
    })

    const sameHouseholdView = await service.getSharedDishRecipe(
      shareToken,
      `Bearer ${partnerAccessToken}`,
    )
    expect(sameHouseholdView.viewerScope).toBe('household')
    expect(sameHouseholdView.latestAdjustReview?.note).toBe('下次少放点盐')

    const outsiderView = await service.getSharedDishRecipe(
      shareToken,
      `Bearer ${outsiderAccessToken}`,
    )
    expect(outsiderView.viewerScope).toBe('preview')
    expect(outsiderView.latestAdjustReview).toBeNull()
  })

  it('rejects sharing dishes without a recipe and rejects tampered share tokens', async () => {
    const prisma = {
      dish: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'dish-no-recipe',
          recipe: null,
        }),
      },
    } as unknown as PrismaService
    const service = new MenuService(
      prisma,
      createSessionService(),
      createRecipesService(),
      new JwtTokenService(),
    )

    await expect(
      service.createDishRecipeShare('user-1', 'dish-no-recipe'),
    ).rejects.toBeInstanceOf(NotFoundException)

    await expect(
      service.getSharedDishRecipe('invalid.token.value'),
    ).rejects.toBeInstanceOf(GoneException)
  })
})

function createSessionService() {
  return {
    getCurrentMembershipForUserId: jest.fn().mockResolvedValue({
      householdId: 'household-1',
      role: 'owner',
    }),
  } as unknown as CurrentSessionService
}

function createRecipesService() {
  return {
    computeTotalMinutes: jest.fn((prep?: number | null, cook?: number | null) =>
      prep == null && cook == null ? null : (prep ?? 0) + (cook ?? 0),
    ),
    toRecipeResponse: jest.fn(),
    getLatestAdjustReviewForDish: jest.fn().mockResolvedValue(null),
  } as unknown as RecipesService
}
