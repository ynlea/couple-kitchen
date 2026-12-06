import type {
  DishRecipe,
  IngredientCategory,
  RecipeDifficulty,
  ShoppingListItem,
  UpsertDishRecipeIngredientInput
} from '../types/recipe'

export const RECIPE_DIFFICULTY_LABELS: Record<RecipeDifficulty, string> = {
  easy: '简单',
  medium: '适中',
  hard: '进阶'
}

export const INGREDIENT_CATEGORY_ORDER: IngredientCategory[] = [
  'produce',
  'meat_egg',
  'seafood',
  'dairy_staple',
  'seasoning',
  'other'
]

export const INGREDIENT_CATEGORY_LABELS: Record<IngredientCategory, string> = {
  produce: '蔬菜水果',
  meat_egg: '肉禽蛋',
  seafood: '海鲜水产',
  dairy_staple: '豆奶主食',
  seasoning: '调料干货',
  other: '其他'
}

export const COMMON_INGREDIENT_UNITS = [
  '克',
  '斤',
  '个',
  '根',
  '瓣',
  '片',
  '勺',
  '汤匙',
  '毫升',
  '把',
  '块'
]

export const COMMON_TEXT_QUANTITIES = ['适量', '少许', '半勺', '一小撮']

const SEASONING_KEYWORDS = [
  '盐', '油', '生抽', '老抽', '酱油', '料酒', '醋', '糖', '蚝油', '淀粉',
  '生粉', '胡椒', '花椒', '八角', '桂皮', '香叶', '豆瓣', '辣椒面', '辣椒粉',
  '孜然', '味精', '鸡精', '松鲜鲜', '番茄酱', '芝麻', '干辣椒', '冰糖', '蜂蜜',
  '黄油', '芝士', '咖喱', '芥末', '五香', '十三香', '醋', '腐乳', '味噌'
]

const MEAT_EGG_KEYWORDS = [
  '肉', '牛', '猪', '鸡', '鸭', '鹅', '羊', '排骨', '里脊', '五花', '腿',
  '翅', '蛋', '培根', '火腿', '香肠', '腊肠', '肥牛', '牛腩'
]

const SEAFOOD_KEYWORDS = [
  '虾', '鱼', '蟹', '贝', '蛤', '螺', '鱿鱼', '墨鱼', '鲍鱼', '海参',
  '生蚝', '带子', '扇贝', '花甲', '紫菜', '海带'
]

const DAIRY_STAPLE_KEYWORDS = [
  '豆腐', '豆皮', '腐竹', '牛奶', '淡奶油', '酸奶', '米', '面', '粉条',
  '粉丝', '年糕', '吐司', '面包', '馒头', '挂面', '意面', '米线', '西米'
]

const PRODUCE_KEYWORDS = [
  '葱', '姜', '蒜', '番茄', '西红柿', '土豆', '胡萝卜', '萝卜', '青菜',
  '生菜', '白菜', '菠菜', '油麦菜', '西兰花', '花菜', '黄瓜', '辣椒',
  '青椒', '红椒', '小米辣', '洋葱', '芹菜', '香菜', '茄子', '豆角',
  '玉米', '菌', '菇', '木耳', '冬瓜', '南瓜', '丝瓜', '苦瓜', '藕',
  '笋', '柠檬', '芒果', '西柚', '苹果', '香蕉', '蒜苗', '韭菜', '芦笋'
]

export function guessIngredientCategory (name: string): IngredientCategory {
  const normalized = name.trim()
  if (!normalized) return 'other'
  if (SEASONING_KEYWORDS.some(word => normalized.includes(word))) return 'seasoning'
  if (SEAFOOD_KEYWORDS.some(word => normalized.includes(word))) return 'seafood'
  if (MEAT_EGG_KEYWORDS.some(word => normalized.includes(word))) return 'meat_egg'
  if (DAIRY_STAPLE_KEYWORDS.some(word => normalized.includes(word))) return 'dairy_staple'
  if (PRODUCE_KEYWORDS.some(word => normalized.includes(word))) return 'produce'
  return 'other'
}

export function formatQuantityValue (value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return ''
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

export function formatIngredientAmount (
  item: {
    quantity: number | null
    unit: string | null
    quantityText: string | null
  },
  scale = 1
): string {
  if (item.quantity !== null && item.quantity !== undefined) {
    const scaled = Math.round(item.quantity * scale * 100) / 100
    const qtyStr = formatQuantityValue(scaled)
    return item.unit ? `${qtyStr} ${item.unit}` : qtyStr
  }
  if (item.quantityText) return item.quantityText
  if (item.unit) return item.unit
  return ''
}

export function formatMinutesLabel (minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return ''
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`
}

export function formatDurationSeconds (seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return ''
  if (seconds < 60) return `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  const restSeconds = seconds % 60
  if (minutes < 60) {
    return restSeconds > 0 ? `${minutes} 分 ${restSeconds} 秒` : `${minutes} 分钟`
  }
  const hours = Math.floor(minutes / 60)
  const restMinutes = minutes % 60
  return restMinutes > 0 ? `${hours} 小时 ${restMinutes} 分` : `${hours} 小时`
}

export function formatTimerClock (remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

/**
 * 从步骤正文自动识别明确的计时时长（用于烹饪模式一键倒计时）。
 */
export function extractInlineDurationSeconds (instruction: string): number | null {
  const text = instruction.trim()
  if (!text) return null

  const hourMinMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:个)?小时(?:\s*(\d+)\s*分(?:钟)?)?/)
  if (hourMinMatch) {
    const hours = Number(hourMinMatch[1])
    const mins = hourMinMatch[2] ? Number(hourMinMatch[2]) : 0
    const total = Math.round(hours * 3600 + mins * 60)
    return total > 0 && total <= 86400 ? total : null
  }

  if (text.includes('半小时') || text.includes('半个小时')) {
    return 1800
  }

  const minSecMatch = text.match(/(\d+(?:\.\d+)?)\s*分(?:钟)?(?:\s*(\d+)\s*秒)?/)
  if (minSecMatch) {
    const mins = Number(minSecMatch[1])
    const secs = minSecMatch[2] ? Number(minSecMatch[2]) : 0
    const total = Math.round(mins * 60 + secs)
    return total > 0 && total <= 86400 ? total : null
  }

  const secMatch = text.match(/(\d+)\s*秒/)
  if (secMatch) {
    const secs = Number(secMatch[1])
    return secs > 0 && secs <= 86400 ? secs : null
  }

  return null
}

/**
 * 确定性批量粘贴食材拆行解析：
 * - `# 分组名` 或 `分组名：` 设为当前分组
 * - 行尾 `(...)` 或 `（...）` 解析为备菜备注
 * - 自动识别「食材 数值 单位」或「食材 适量/少许」
 */
export function parseBatchIngredientsText (rawText: string): UpsertDishRecipeIngredientInput[] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

  let currentGroup: string | null = null
  const result: UpsertDishRecipeIngredientInput[] = []

  for (const rawLine of lines) {
    if (/^#+\s*/.test(rawLine)) {
      const heading = rawLine.replace(/^#+\s*/, '').replace(/[:：]$/, '').trim()
      if (heading) currentGroup = heading.slice(0, 40)
      continue
    }

    if (/^[^\s\d]{1,20}[:：]$/.test(rawLine)) {
      currentGroup = rawLine.slice(0, -1).trim()
      continue
    }

    let line = rawLine.replace(/^[-*•·]\s*/, '').replace(/^\d+[.、)]\s*/, '').trim()
    if (!line) continue

    let prepNote: string | null = null
    const noteMatch = line.match(/[（(]([^()（）]{1,60})[）)]\s*$/)
    if (noteMatch) {
      prepNote = noteMatch[1].trim()
      line = line.slice(0, noteMatch.index).trim()
    }

    // 优先匹配：名称 + 数值 + 可选单位（如：鸡蛋 3个 / 牛肉 500g / 生抽 1.5 勺）
    const numMatch = line.match(/^(.+?)[\s:：,，]+(\d+(?:\.\d{1,2})?)\s*([^\d\s]{0,12})$/)
    if (numMatch) {
      const name = numMatch[1].trim().slice(0, 60)
      const quantity = Number(numMatch[2])
      const unit = numMatch[3].trim().slice(0, 20) || null
      if (name) {
        result.push({
          groupName: currentGroup,
          name,
          quantity: Number.isFinite(quantity) ? quantity : null,
          unit,
          quantityText: null,
          prepNote,
          category: guessIngredientCategory(name),
          isOptional: false
        })
        continue
      }
    }

    // 次匹配：名称 + 常见模糊用量文本（如：盐 适量 / 葱花 少许）
    const textMatch = line.match(/^(.+?)[\s:：,，]+(适量|少许|若干|半勺|一小撮|一点|按口味.*)$/)
    if (textMatch) {
      const name = textMatch[1].trim().slice(0, 60)
      const quantityText = textMatch[2].trim().slice(0, 40)
      if (name) {
        result.push({
          groupName: currentGroup,
          name,
          quantity: null,
          unit: null,
          quantityText,
          prepNote,
          category: guessIngredientCategory(name),
          isOptional: false
        })
        continue
      }
    }

    // 兜底：空白拆成名称与用量文本，否则整行作为食材名
    const parts = line.split(/\s+/)
    if (parts.length >= 2) {
      const name = parts[0].trim().slice(0, 60)
      const rest = parts.slice(1).join(' ').trim().slice(0, 40)
      result.push({
        groupName: currentGroup,
        name,
        quantity: null,
        unit: null,
        quantityText: rest || null,
        prepNote,
        category: guessIngredientCategory(name),
        isOptional: false
      })
      continue
    }

    const name = line.slice(0, 60)
    result.push({
      groupName: currentGroup,
      name,
      quantity: null,
      unit: null,
      quantityText: null,
      prepNote,
      category: guessIngredientCategory(name),
      isOptional: false
    })
  }

  return result
}

export function buildRecipeShareText (
  dishName: string,
  recipe: DishRecipe,
  targetServings?: number
): string {
  const servings = targetServings ?? recipe.servings
  const scale = servings / Math.max(1, recipe.servings)
  const lines: string[] = [`【${dishName}】`]

  const meta: string[] = [`${servings} 人份`]
  if (recipe.totalMinutes) meta.push(`约 ${formatMinutesLabel(recipe.totalMinutes)}`)
  if (recipe.difficulty) meta.push(`难度：${RECIPE_DIFFICULTY_LABELS[recipe.difficulty]}`)
  lines.push(meta.join(' · '))

  if (recipe.ingredients.length > 0) {
    lines.push('', '食材：')
    let lastGroup: string | null = null
    for (const ing of recipe.ingredients) {
      if (ing.groupName && ing.groupName !== lastGroup) {
        lines.push(`# ${ing.groupName}`)
        lastGroup = ing.groupName
      }
      const amount = formatIngredientAmount(ing, scale)
      const note = ing.prepNote ? `（${ing.prepNote}）` : ''
      const optional = ing.isOptional ? ' [可选]' : ''
      lines.push(`- ${ing.name}${amount ? ` ${amount}` : ''}${note}${optional}`)
    }
  }

  if (recipe.steps.length > 0) {
    lines.push('', '步骤：')
    let lastSection: string | null = null
    recipe.steps.forEach((step, idx) => {
      if (step.sectionName && step.sectionName !== lastSection) {
        lines.push(`【${step.sectionName}】`)
        lastSection = step.sectionName
      }
      lines.push(`${idx + 1}. ${step.instruction}`)
      if (step.tip) {
        lines.push(`   小贴士：${step.tip}`)
      }
    })
  }

  if (recipe.notes) {
    lines.push('', `备注：${recipe.notes}`)
  }

  return lines.join('\n')
}

export function buildRecipeShareCardTitle (dishName: string, totalMinutes?: number | null): string {
  const cleanName = dishName.trim()
  if (!cleanName) return '分享一道好做的家常菜谱'
  const duration = formatMinutesLabel(totalMinutes)
  return duration ? `${cleanName} · 菜谱做法（约 ${duration}）` : `${cleanName} · 菜谱做法`
}

export function formatShareExpiryDate (expiresAt: string | null | undefined): string {
  if (!expiresAt) return ''
  const parsed = new Date(expiresAt)
  if (Number.isNaN(parsed.getTime())) return ''
  const month = parsed.getMonth() + 1
  const day = parsed.getDate()
  return `${month}月${day}日`
}

export function buildShoppingListShareText (items: ShoppingListItem[]): string {
  const unchecked = items.filter(item => !item.isChecked)
  if (unchecked.length === 0) return '买菜清单目前没有待购食材。'

  const lines: string[] = [`【家庭买菜清单（待买 ${unchecked.length} 项）】`]
  for (const category of INGREDIENT_CATEGORY_ORDER) {
    const group = unchecked.filter(item => item.category === category)
    if (group.length === 0) continue
    lines.push('', `${INGREDIENT_CATEGORY_LABELS[category]}：`)
    for (const item of group) {
      const amount = formatIngredientAmount(item, 1)
      const note = item.note ? `（${item.note}）` : ''
      lines.push(`- ${item.name}${amount ? ` ${amount}` : ''}${note}`)
    }
  }

  return lines.join('\n')
}
