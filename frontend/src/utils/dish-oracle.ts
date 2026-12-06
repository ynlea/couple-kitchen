import type { Dish, DishCategory } from '../types/dish'

export type OracleMode = 'single' | 'combo'

export interface OracleCategoryOption {
  id: string
  name: string
  count: number
}

export interface PickOracleOptions {
  categoryId: string
  mode: OracleMode
  excludeIds?: string[]
  random?: () => number
}

export interface BuildReelStripOptions {
  length?: number
  startDish?: Dish | null
  random?: () => number
}

export const ALL_ORACLE_CATEGORY_ID = 'all'

/**
 * 过滤掉没有有效菜品的空分类，供菜单页与「今天吃啥」复用
 */
export function filterNonEmptyMenuCategories (categories: DishCategory[]): DishCategory[] {
  return categories.filter(category => (
    Array.isArray(category.dishes) && category.dishes.some(dish => Boolean(dish?.id))
  ))
}

/**
 * 构建「今天吃什么」可选分类列表（首位为全部菜品，仅保留有菜的分类）
 */
export function buildOracleCategoryOptions (categories: DishCategory[]): OracleCategoryOption[] {
  const seen = new Set<string>()
  const perCategory: OracleCategoryOption[] = []

  for (const category of categories) {
    const uniqueInCat = category.dishes.filter(dish => Boolean(dish?.id))
    if (uniqueInCat.length === 0) continue
    for (const dish of uniqueInCat) {
      seen.add(dish.id)
    }
    perCategory.push({
      id: category.id,
      name: category.name,
      count: uniqueInCat.length
    })
  }

  return [
    { id: ALL_ORACLE_CATEGORY_ID, name: '全部菜品', count: seen.size },
    ...perCategory
  ]
}

/**
 * 按分类获取去重后的候选菜品池
 */
export function getOraclePool (categories: DishCategory[], categoryId: string): Dish[] {
  const seen = new Set<string>()
  const result: Dish[] = []

  const targetCategories = categoryId === ALL_ORACLE_CATEGORY_ID
    ? categories
    : categories.filter(cat => cat.id === categoryId)

  for (const category of targetCategories) {
    for (const dish of category.dishes) {
      if (!dish?.id || seen.has(dish.id)) continue
      seen.add(dish.id)
      result.push(dish)
    }
  }

  return result
}

function pickOneFromPool (pool: Dish[], excludeSet: Set<string>, random: () => number): Dish | null {
  if (pool.length === 0) return null
  const preferred = pool.filter(dish => !excludeSet.has(dish.id))
  const candidates = preferred.length > 0 ? preferred : pool
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length))
  return candidates[index] ?? candidates[0] ?? null
}

/**
 * 按模式抽取 1 道或 2 道菜：
 * - single：避开上一道已抽结果（菜池 > 1 时）
 * - combo：全部分类下优先跨两个不同分类搭配两道菜，提升一顿饭的搭配感
 */
export function pickOracleDishes (categories: DishCategory[], options: PickOracleOptions): Dish[] {
  const random = options.random ?? Math.random
  const pool = getOraclePool(categories, options.categoryId)
  if (pool.length === 0) return []

  const excludeSet = new Set(options.excludeIds ?? [])

  if (options.mode === 'single' || pool.length === 1) {
    const first = pickOneFromPool(pool, excludeSet, random)
    return first ? [first] : []
  }

  const first = pickOneFromPool(pool, excludeSet, random)
  if (!first) return []

  const nextExclude = new Set(excludeSet)
  nextExclude.add(first.id)

  // 全部分类模式下优先从不同分类挑第二道，形成「主菜 + 搭档」效果
  if (options.categoryId === ALL_ORACLE_CATEGORY_ID) {
    const firstCategoryIds = new Set(
      categories
        .filter(cat => cat.dishes.some(dish => dish.id === first.id))
        .map(cat => cat.id)
    )
    const crossCategoryPool = pool.filter(dish => (
      dish.id !== first.id
      && categories.some(cat => !firstCategoryIds.has(cat.id) && cat.dishes.some(item => item.id === dish.id))
    ))

    if (crossCategoryPool.length > 0) {
      const second = pickOneFromPool(crossCategoryPool, nextExclude, random)
      if (second) return [first, second]
    }
  }

  const remaining = pool.filter(dish => dish.id !== first.id)
  const second = pickOneFromPool(remaining, nextExclude, random)
  return second ? [first, second] : [first]
}

/**
 * 构建滚筒垂直滚动轨道：
 * - 首项固定为上一轮停留菜品（消除再次开摇时的跳帧感）
 * - 中间填充随机菜品并尽量避免相邻重复
 * - 末项精确锁定本轮中选菜品
 */
export function buildReelStrip (pool: Dish[], target: Dish, options: BuildReelStripOptions = {}): Dish[] {
  const random = options.random ?? Math.random
  const stripLength = Math.max(4, options.length ?? 11)
  const candidates = pool.length > 0 ? pool : [target]
  const strip: Dish[] = []

  const first = options.startDish && candidates.some(item => item.id === options.startDish?.id)
    ? options.startDish
    : pickOneFromPool(candidates, new Set([target.id]), random) ?? target

  strip.push(first)

  for (let i = 1; i < stripLength - 1; i += 1) {
    const prevId = strip[i - 1]?.id
    const avoid = new Set<string>()
    if (prevId) avoid.add(prevId)
    if (i === stripLength - 2 && candidates.length > 2) {
      avoid.add(target.id)
    }
    const filler = pickOneFromPool(candidates, avoid, random) ?? target
    strip.push(filler)
  }

  strip.push(target)
  return strip
}
