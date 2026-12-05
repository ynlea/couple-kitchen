import type { AdminCategory, AdminDish } from '../types/admin'

export const DISH_TAG_PRESETS = [
  '招牌',
  '家常',
  '下饭',
  '快手',
  '清淡',
  '微辣',
  '汤羹',
  '甜点'
] as const

export const MAX_DISH_IMAGES = 6
export const MAX_DISH_TAGS = 8
export const MAX_DISH_NAME_LENGTH = 50

/** 计算有序条目上移或下移时的新排序值对，确保即使原 sortOrder 相同也能产生稳定顺序。 */
export function buildOrderSwapUpdates (
  items: readonly { id: string; sortOrder: number }[],
  index: number,
  direction: -1 | 1
): Array<{ id: string; sortOrder: number }> {
  const targetIndex = index + direction
  if (index < 0 || targetIndex < 0 || index >= items.length || targetIndex >= items.length) {
    return []
  }

  const reordered = [...items]
  const [moved] = reordered.splice(index, 1)
  reordered.splice(targetIndex, 0, moved)

  // 重新赋予连续步长（10, 20, 30...），只返回真正发生变化的条目以减少请求数
  const updates: Array<{ id: string; sortOrder: number }> = []
  reordered.forEach((item, nextIndex) => {
    const nextOrder = (nextIndex + 1) * 10
    if (item.sortOrder !== nextOrder) {
      updates.push({ id: item.id, sortOrder: nextOrder })
    }
  })

  return updates
}

/** 计算分类上移或下移时的新排序值对。 */
export function buildCategorySwapUpdates (
  activeCategories: readonly Pick<AdminCategory, 'id' | 'sortOrder'>[],
  index: number,
  direction: -1 | 1
): Array<{ id: string; sortOrder: number }> {
  return buildOrderSwapUpdates(activeCategories, index, direction)
}

/** 计算同分类下菜品上移或下移时的新排序值对。 */
export function buildDishSwapUpdates (
  categoryDishes: readonly Pick<AdminDish, 'id' | 'sortOrder'>[],
  index: number,
  direction: -1 | 1
): Array<{ id: string; sortOrder: number }> {
  return buildOrderSwapUpdates(categoryDishes, index, direction)
}

/** 生成复制菜品的默认名称，控制长度不超过表单上限。 */
export function buildClonedDishName (sourceName: string): string {
  const clean = sourceName.trim()
  if (!clean) return '新菜品（副本）'
  const suffix = '（副本）'
  const maxBaseLength = Math.max(1, MAX_DISH_NAME_LENGTH - suffix.length)
  return `${clean.slice(0, maxBaseLength)}${suffix}`
}

/** 菜品管理页筛选：过滤归档菜品，按分类、上架态和关键词筛选并按 sortOrder 升序排列。 */
export function filterManageDishes (
  dishes: readonly AdminDish[],
  options: {
    categoryFilter: string
    keyword: string
  }
): AdminDish[] {
  const query = options.keyword.trim().toLowerCase()
  return dishes
    .filter(dish => {
      if (dish.archivedAt) return false
      if (options.categoryFilter === 'hidden' && dish.isActive) return false
      if (
        options.categoryFilter !== 'all' &&
        options.categoryFilter !== 'hidden' &&
        dish.categoryId !== options.categoryFilter
      ) {
        return false
      }
      if (!query) return true
      const haystack = [dish.name, dish.description, ...dish.tags].join(' ').toLowerCase()
      return haystack.includes(query)
    })
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

/** 清理并去重菜品标签，限制单条长度和最大数量。 */
export function normalizeDishTags (tags: readonly string[]): string[] {
  const result: string[] = []
  const seen = new Set<string>()
  for (const raw of tags) {
    const clean = raw.trim().slice(0, 24)
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    result.push(clean)
    if (result.length >= MAX_DISH_TAGS) break
  }
  return result
}
