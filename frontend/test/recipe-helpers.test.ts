import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildShoppingListShareText,
  extractInlineDurationSeconds,
  formatIngredientAmount,
  parseBatchIngredientsText
} from '../src/utils/recipe-helpers.ts'
import type { ShoppingListItem } from '../src/types/recipe.ts'

test('parseBatchIngredientsText handles groups, numeric quantities, prep notes, and fuzzy text', () => {
  const input = [
    '# 主料',
    '鸡蛋 3个（打散）',
    '番茄 2 个(去皮切块)',
    '料汁：',
    '- 生抽 1.5勺',
    '盐 适量'
  ].join('\n')

  const parsed = parseBatchIngredientsText(input)
  assert.equal(parsed.length, 4)

  assert.equal(parsed[0].groupName, '主料')
  assert.equal(parsed[0].name, '鸡蛋')
  assert.equal(parsed[0].quantity, 3)
  assert.equal(parsed[0].unit, '个')
  assert.equal(parsed[0].prepNote, '打散')
  assert.equal(parsed[0].category, 'meat_egg')

  assert.equal(parsed[1].name, '番茄')
  assert.equal(parsed[1].quantity, 2)
  assert.equal(parsed[1].unit, '个')
  assert.equal(parsed[1].prepNote, '去皮切块')
  assert.equal(parsed[1].category, 'produce')

  assert.equal(parsed[2].groupName, '料汁')
  assert.equal(parsed[2].name, '生抽')
  assert.equal(parsed[2].quantity, 1.5)
  assert.equal(parsed[2].unit, '勺')
  assert.equal(parsed[2].category, 'seasoning')

  assert.equal(parsed[3].groupName, '料汁')
  assert.equal(parsed[3].name, '盐')
  assert.equal(parsed[3].quantity, null)
  assert.equal(parsed[3].quantityText, '适量')
  assert.equal(parsed[3].category, 'seasoning')
})

test('extractInlineDurationSeconds parses Chinese duration expressions cleanly', () => {
  assert.equal(extractInlineDurationSeconds('小火慢炖 15 分钟至软烂'), 900)
  assert.equal(extractInlineDurationSeconds('大火爆炒30秒出锅'), 30)
  assert.equal(extractInlineDurationSeconds('转小火焖 1 小时 20 分'), 4800)
  assert.equal(extractInlineDurationSeconds('冷藏腌制半小时'), 1800)
  assert.equal(extractInlineDurationSeconds('翻炒均匀即可装盘'), null)
})

test('formatIngredientAmount scales numeric amounts while preserving fuzzy quantities', () => {
  assert.equal(
    formatIngredientAmount({ quantity: 2, unit: '个', quantityText: null }, 1.5),
    '3 个'
  )
  assert.equal(
    formatIngredientAmount({ quantity: null, unit: null, quantityText: '适量' }, 2),
    '适量'
  )
})

test('buildShoppingListShareText formats unchecked items cleanly', () => {
  const listItems: ShoppingListItem[] = [
    {
      id: 'sl-1',
      name: '鸡蛋',
      category: 'meat_egg',
      quantity: 5,
      unit: '个',
      quantityText: null,
      note: null,
      isChecked: false,
      checkedAt: null,
      isManual: false,
      sourceEntries: [],
      sortOrder: 0,
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z'
    },
    {
      id: 'sl-2',
      name: '已买番茄',
      category: 'produce',
      quantity: 2,
      unit: '个',
      quantityText: null,
      note: null,
      isChecked: true,
      checkedAt: '2026-12-05T00:00:00.000Z',
      isManual: false,
      sourceEntries: [],
      sortOrder: 1,
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z'
    }
  ]

  const shoppingText = buildShoppingListShareText(listItems)
  assert.match(shoppingText, /待买 1 项/)
  assert.match(shoppingText, /鸡蛋 5 个/)
  assert.doesNotMatch(shoppingText, /已买番茄/)
})
