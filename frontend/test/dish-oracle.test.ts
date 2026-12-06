import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dish, DishCategory } from '../src/types/dish.ts'
import {
  ALL_ORACLE_CATEGORY_ID,
  buildOracleCategoryOptions,
  buildReelStrip,
  filterNonEmptyMenuCategories,
  getOraclePool,
  pickOracleDishes
} from '../src/utils/dish-oracle.ts'

function makeDish (id: string, name: string): Dish {
  return { id, name, description: '', imageUrl: '', tags: [] }
}

const SAMPLE_CATEGORIES: DishCategory[] = [
  {
    id: 'hot',
    name: '热菜',
    dishes: [makeDish('d1', '可乐鸡翅'), makeDish('d2', '番茄炒蛋')]
  },
  {
    id: 'empty',
    name: '空分类',
    dishes: []
  },
  {
    id: 'drink',
    name: '饮品',
    dishes: [makeDish('d3', '青柠苏打'), makeDish('d4', '桂花拿铁')]
  }
]

test('filterNonEmptyMenuCategories removes categories without active dishes', () => {
  const filtered = filterNonEmptyMenuCategories(SAMPLE_CATEGORIES)
  assert.deepEqual(filtered.map(category => category.id), ['hot', 'drink'])
})

test('buildOracleCategoryOptions skips empty categories and deduplicates total', () => {
  const options = buildOracleCategoryOptions(SAMPLE_CATEGORIES)
  assert.deepEqual(options, [
    { id: ALL_ORACLE_CATEGORY_ID, name: '全部菜品', count: 4 },
    { id: 'hot', name: '热菜', count: 2 },
    { id: 'drink', name: '饮品', count: 2 }
  ])
})

test('pickOracleDishes single mode avoids previously picked dish when possible', () => {
  const picked = pickOracleDishes(SAMPLE_CATEGORIES, {
    categoryId: 'hot',
    mode: 'single',
    excludeIds: ['d1'],
    random: () => 0
  })
  assert.equal(picked.length, 1)
  assert.equal(picked[0].id, 'd2')
})

test('pickOracleDishes combo mode pairs dishes from two different categories in all view', () => {
  const picked = pickOracleDishes(SAMPLE_CATEGORIES, {
    categoryId: ALL_ORACLE_CATEGORY_ID,
    mode: 'combo',
    random: () => 0
  })
  assert.equal(picked.length, 2)
  assert.equal(picked[0].id, 'd1')
  assert.equal(picked[1].id, 'd3')
})

test('pickOracleDishes combo mode works inside one category and falls back for 1-dish pools', () => {
  const inCat = pickOracleDishes(SAMPLE_CATEGORIES, {
    categoryId: 'drink',
    mode: 'combo',
    random: () => 0
  })
  assert.equal(inCat.length, 2)
  assert.notEqual(inCat[0].id, inCat[1].id)

  const singleOnly: DishCategory[] = [{ id: 'only', name: '唯一', dishes: [makeDish('x1', '炒饭')] }]
  const fallback = pickOracleDishes(singleOnly, {
    categoryId: ALL_ORACLE_CATEGORY_ID,
    mode: 'combo',
    random: () => 0
  })
  assert.deepEqual(fallback.map(d => d.id), ['x1'])
})

test('buildReelStrip begins at startDish, ends at target, and avoids adjacent duplicates', () => {
  const pool = getOraclePool(SAMPLE_CATEGORIES, ALL_ORACLE_CATEGORY_ID)
  const start = pool[0]
  const target = pool[3]
  const strip = buildReelStrip(pool, target, {
    length: 12,
    startDish: start,
    random: () => 0.37
  })

  assert.equal(strip.length, 12)
  assert.equal(strip[0].id, start.id)
  assert.equal(strip[strip.length - 1].id, target.id)
  for (let i = 1; i < strip.length; i += 1) {
    assert.notEqual(strip[i].id, strip[i - 1].id, `adjacent duplicate at index ${i}`)
  }
})
