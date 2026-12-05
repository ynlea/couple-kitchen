import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCategorySwapUpdates,
  buildClonedDishName,
  buildDishSwapUpdates,
  filterManageDishes,
  MAX_DISH_NAME_LENGTH,
  normalizeDishTags
} from '../src/utils/admin-menu-helpers.ts'
import type { AdminDish } from '../src/types/admin.ts'

function createDish (overrides: Partial<AdminDish> = {}): AdminDish {
  return {
    id: 'dish-1',
    categoryId: 'cat-1',
    name: '番茄炒蛋',
    description: '酸甜下饭',
    imageUrl: null,
    imageObjectKey: null,
    images: [],
    tags: ['家常', '下饭'],
    sortOrder: 10,
    isActive: true,
    archivedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides
  }
}

test('buildCategorySwapUpdates normalizes equal sortOrders and swaps cleanly', () => {
  const categories = [
    { id: 'c1', sortOrder: 0 },
    { id: 'c2', sortOrder: 0 },
    { id: 'c3', sortOrder: 0 }
  ]
  const updates = buildCategorySwapUpdates(categories, 1, -1)
  assert.deepEqual(updates, [
    { id: 'c2', sortOrder: 10 },
    { id: 'c1', sortOrder: 20 },
    { id: 'c3', sortOrder: 30 }
  ])

  // Out of bounds returns empty updates
  assert.deepEqual(buildCategorySwapUpdates(categories, 0, -1), [])
  assert.deepEqual(buildCategorySwapUpdates(categories, 2, 1), [])
})

test('filterManageDishes excludes archived items and filters by category, hidden state, and keyword', () => {
  const dishes = [
    createDish({ id: 'd1', categoryId: 'c1', name: '番茄炒蛋', isActive: true }),
    createDish({ id: 'd2', categoryId: 'c2', name: '红烧肉', tags: ['招牌'], isActive: false }),
    createDish({ id: 'd3', categoryId: 'c1', name: '旧菜品', archivedAt: '2026-12-02T00:00:00.000Z' })
  ]

  assert.deepEqual(
    filterManageDishes(dishes, { categoryFilter: 'all', keyword: '' }).map(d => d.id),
    ['d1', 'd2']
  )
  assert.deepEqual(
    filterManageDishes(dishes, { categoryFilter: 'hidden', keyword: '' }).map(d => d.id),
    ['d2']
  )
  assert.deepEqual(
    filterManageDishes(dishes, { categoryFilter: 'c1', keyword: '蛋' }).map(d => d.id),
    ['d1']
  )
  assert.deepEqual(
    filterManageDishes(dishes, { categoryFilter: 'all', keyword: '招牌' }).map(d => d.id),
    ['d2']
  )
})

test('normalizeDishTags trims, deduplicates, and caps at 8 tags', () => {
  const tags = normalizeDishTags([
    ' 家常 ',
    '家常',
    '',
    '1', '2', '3', '4', '5', '6', '7', '8', '9'
  ])
  assert.equal(tags.length, 8)
  assert.equal(tags[0], '家常')
})

test('buildDishSwapUpdates reorders dishes cleanly and returns minimal sortOrder patches', () => {
  const dishes = [
    { id: 'd1', sortOrder: 10 },
    { id: 'd2', sortOrder: 20 },
    { id: 'd3', sortOrder: 30 }
  ]
  assert.deepEqual(buildDishSwapUpdates(dishes, 2, -1), [
    { id: 'd3', sortOrder: 20 },
    { id: 'd2', sortOrder: 30 }
  ])
  assert.deepEqual(buildDishSwapUpdates(dishes, 0, -1), [])
})

test('filterManageDishes sorts results by sortOrder ascending', () => {
  const dishes = [
    createDish({ id: 'd2', categoryId: 'c1', sortOrder: 30 }),
    createDish({ id: 'd1', categoryId: 'c1', sortOrder: 10 }),
    createDish({ id: 'd3', categoryId: 'c1', sortOrder: 20 })
  ]
  assert.deepEqual(
    filterManageDishes(dishes, { categoryFilter: 'c1', keyword: '' }).map(d => d.id),
    ['d1', 'd3', 'd2']
  )
})

test('buildClonedDishName appends copy suffix and respects max length', () => {
  assert.equal(buildClonedDishName('番茄牛腩'), '番茄牛腩（副本）')
  const longName = '一'.repeat(60)
  const cloned = buildClonedDishName(longName)
  assert.equal(cloned.length, MAX_DISH_NAME_LENGTH)
  assert.ok(cloned.endsWith('（副本）'))
})
