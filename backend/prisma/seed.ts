import { HouseholdRole, PlatformRole, PrismaClient } from '@prisma/client'
import { DEFAULT_MENU_CATEGORIES } from '../src/menu/default-menu'

const prisma = new PrismaClient()

const demoUsers = [
  {
    wechatOpenid: 'local-demo-user-one',
    nickname: 'Demo One',
    // Promote first demo user so local admin-web platform overview is easy to verify.
    // Production grants should update users.platform_role directly.
    platformRole: PlatformRole.admin
  },
  {
    wechatOpenid: 'local-demo-user-two',
    nickname: 'Demo Two',
    platformRole: PlatformRole.none
  }
]

const demoHousehold = {
  inviteCode: 'LOCAL-DEMO',
  name: 'Local Demo Home'
}

interface SeedDish {
  name: string
  description: string
  tags: string[]
  sortOrder: number
}

interface SeedCategory {
  name: string
  sortOrder: number
  dishes: SeedDish[]
}

const seedCategories: SeedCategory[] = [
  {
    name: 'Daily Favorites',
    sortOrder: 10,
    dishes: [
      {
        name: 'Tomato Eggs',
        description: 'Soft eggs with bright tomato sauce.',
        tags: ['home', 'quick'],
        sortOrder: 10
      },
      {
        name: 'Garlic Greens',
        description: 'Simple seasonal greens with garlic.',
        tags: ['vegetable', 'light'],
        sortOrder: 20
      }
    ]
  },
  {
    name: 'Comfort Meals',
    sortOrder: 20,
    dishes: [
      {
        name: 'Chicken Rice Bowl',
        description: 'Warm rice bowl with tender chicken.',
        tags: ['rice', 'filling'],
        sortOrder: 10
      },
      {
        name: 'Beef Noodle Soup',
        description: 'Noodles in a slow-style beef broth.',
        tags: ['noodles', 'soup'],
        sortOrder: 20
      }
    ]
  },
  {
    name: 'Treats',
    sortOrder: 30,
    dishes: [
      {
        name: 'Berry Yogurt',
        description: 'Chilled yogurt with berries.',
        tags: ['dessert', 'cold'],
        sortOrder: 10
      }
    ]
  }
]

async function upsertDemoUsers () {
  return Promise.all(demoUsers.map(user => prisma.user.upsert({
    where: {
      wechatOpenid: user.wechatOpenid
    },
    update: {
      nickname: user.nickname,
      platformRole: user.platformRole
    },
    create: {
      wechatOpenid: user.wechatOpenid,
      nickname: user.nickname,
      platformRole: user.platformRole
    }
  })))
}

async function upsertHousehold () {
  return prisma.household.upsert({
    where: {
      inviteCode: demoHousehold.inviteCode
    },
    update: {
      name: demoHousehold.name
    },
    create: demoHousehold
  })
}

async function upsertMembership (
  householdId: string,
  userId: string,
  role: HouseholdRole
) {
  return prisma.householdMember.upsert({
    where: {
      householdId_userId: {
        householdId,
        userId
      }
    },
    update: {
      role
    },
    create: {
      householdId,
      userId,
      role
    }
  })
}

async function upsertCategory (
  householdId: string,
  category: SeedCategory
) {
  const existing = await prisma.dishCategory.findFirst({
    where: {
      householdId,
      name: category.name
    }
  })

  if (existing) {
    return prisma.dishCategory.update({
      where: {
        id: existing.id
      },
      data: {
        sortOrder: category.sortOrder
      }
    })
  }

  return prisma.dishCategory.create({
    data: {
      householdId,
      name: category.name,
      sortOrder: category.sortOrder
    }
  })
}

async function upsertDish (
  categoryId: string,
  dish: SeedDish
) {
  const existing = await prisma.dish.findFirst({
    where: {
      categoryId,
      name: dish.name
    }
  })

  const data = {
    description: dish.description,
    tags: dish.tags,
    sortOrder: dish.sortOrder,
    isActive: true
  }

  if (existing) {
    return prisma.dish.update({
      where: {
        id: existing.id
      },
      data
    })
  }

  return prisma.dish.create({
    data: {
      categoryId,
      name: dish.name,
      ...data
    }
  })
}

async function seedMenu (householdId: string) {
  for (const category of seedCategories) {
    const savedCategory = await upsertCategory(householdId, category)

    for (const dish of category.dishes) {
      await upsertDish(savedCategory.id, dish)
    }
  }
}

async function seedDefaultMenu () {
  for (const category of DEFAULT_MENU_CATEGORIES) {
    const savedCategory = await prisma.dishCategory.upsert({
      where: {
        id: category.id
      },
      update: {
        householdId: null,
        name: category.name,
        sortOrder: category.sortOrder
      },
      create: {
        id: category.id,
        householdId: null,
        name: category.name,
        sortOrder: category.sortOrder
      }
    })

    for (const dish of category.dishes) {
      const savedDish = await prisma.dish.upsert({
        where: {
          id: dish.id
        },
        update: {
          categoryId: savedCategory.id,
          name: dish.name,
          description: dish.description,
          imageUrl: dish.imageUrl,
          tags: dish.tags,
          sortOrder: dish.sortOrder,
          isActive: true
        },
        create: {
          id: dish.id,
          categoryId: savedCategory.id,
          name: dish.name,
          description: dish.description,
          imageUrl: dish.imageUrl,
          tags: dish.tags,
          sortOrder: dish.sortOrder,
          isActive: true
        }
      })

      if (dish.imageUrl) {
        await prisma.dishImage.upsert({
          where: {
            dishId_sortOrder: {
              dishId: savedDish.id,
              sortOrder: 0
            }
          },
          update: {
            imageUrl: dish.imageUrl,
            imageObjectKey: null
          },
          create: {
            dishId: savedDish.id,
            imageUrl: dish.imageUrl,
            sortOrder: 0
          }
        })
      }
    }
  }
}

async function main () {
  const [owner, member] = await upsertDemoUsers()
  const household = await upsertHousehold()

  await upsertMembership(household.id, owner.id, HouseholdRole.owner)
  await upsertMembership(household.id, member.id, HouseholdRole.member)
  await seedDefaultMenu()
  await seedMenu(household.id)
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
