// 光遇光翼统计的静态数据表：主图按 2026-12-04 最终拆分表按跑图自然段细分，总翼数与线上口径一致。
export const SKY_WINGS_STORAGE_KEY = 'sky-wings:v1'

/** 重生门自带的那 1 个翼，已经算在基础翼里，不能再勾选。 */
export const SKY_WINGS_REBIRTH_WING = 1

/** 跑满一轮可增加的翼数（七大图 118 + 云巢 2 + 远古回忆 6 - 基础 1）。 */
export const SKY_WINGS_ROUND_CAPACITY = 125

export type SkyMapChild = {
  id: string
  name: string
  wings: number
  /** 合并或易混淆分区的简短范围提示（如「含大厅 1」「神庙后圣池」）。 */
  hint?: string
}

export type SkyMapGroup = {
  id: string
  name: string
  wings: number
  children: SkyMapChild[]
}

/** 大地图分组，云巢和远古回忆各自单独一组；主图按跑图顺序拆分为小地图。 */
export const SKY_MAP_GROUPS: SkyMapGroup[] = [
  {
    id: 'dawn',
    name: '晨岛',
    wings: 11,
    children: [
      { id: 'dawn-main', name: '主图', wings: 7 },
      { id: 'dawn-trial', name: '预言试炼', wings: 4 }
    ]
  },
  {
    id: 'prairie',
    name: '云野',
    wings: 24,
    children: [
      { id: 'prairie-butterfly', name: '蝴蝶平原', hint: '含大厅 1', wings: 3 },
      { id: 'prairie-cave', name: '幽光山洞', wings: 2 },
      { id: 'prairie-bird-nest', name: '云顶浮石', wings: 2 },
      { id: 'prairie-village', name: '三塔图', hint: '含神庙上 2 翼', wings: 5 },
      { id: 'prairie-eight-player', name: '八人门', wings: 1 },
      { id: 'prairie-sanctuary', name: '圣岛', wings: 8 },
      { id: 'prairie-peak', name: '云峰', wings: 3 }
    ]
  },
  {
    id: 'forest',
    name: '雨林',
    wings: 21,
    children: [
      { id: 'forest-courtyard', name: '静谧庭院', wings: 2 },
      { id: 'forest-brook', name: '荧光森林', wings: 4 },
      { id: 'forest-boneyard', name: '密林遗迹', wings: 3 },
      { id: 'forest-clearing', name: '秘密花园', wings: 2 },
      { id: 'forest-cavern', name: '地下溶洞', wings: 4 },
      { id: 'forest-temple', name: '神庙', hint: '神庙后圣池', wings: 1 },
      { id: 'forest-treehouse', name: '大树屋', wings: 2 },
      { id: 'forest-wind-path', name: '风行网道', wings: 2 },
      { id: 'forest-bird', name: '青鸟', wings: 1 }
    ]
  },
  {
    id: 'valley',
    name: '霞谷',
    wings: 17,
    children: [
      { id: 'valley-rink', name: '溜冰场', hint: '含大厅斜坡 1', wings: 3 },
      { id: 'valley-sliding-race', name: '滑行赛道', wings: 1 },
      { id: 'valley-citadel', name: '霞光城', wings: 2 },
      { id: 'valley-flying-race', name: '飞行赛道', wings: 2 },
      { id: 'valley-coliseum', name: '竞技场', hint: '路中央 1 + 神庙门口金像 1', wings: 2 },
      { id: 'valley-temple', name: '神庙', hint: '神庙内迷宫 1', wings: 1 },
      { id: 'valley-dream-village', name: '圆梦村', wings: 3 },
      { id: 'valley-snow-peak', name: '雪隐峰', wings: 2 },
      { id: 'valley-theater', name: '圆梦村剧场', wings: 1 }
    ]
  },
  {
    id: 'wasteland',
    name: '墓土',
    wings: 18,
    children: [
      { id: 'wasteland-bailey', name: '边陲荒野', wings: 2 },
      { id: 'wasteland-one-krill', name: '一龙图', wings: 2 },
      { id: 'wasteland-four-krill', name: '四龙图', wings: 4 },
      { id: 'wasteland-shipwreck', name: '沉船', wings: 3 },
      { id: 'wasteland-battlefield', name: '远古战场', wings: 2 },
      { id: 'wasteland-temple', name: '神庙', hint: '神庙内污水池边', wings: 1 },
      { id: 'wasteland-ark', name: '方舟', wings: 2 },
      { id: 'wasteland-abyss', name: '潜海季', wings: 2 }
    ]
  },
  {
    id: 'vault',
    name: '禁阁',
    wings: 16,
    children: [
      { id: 'vault-f1', name: '一层', wings: 1 },
      { id: 'vault-f3-f4', name: '三四层', hint: '三层 1 + 四层 2', wings: 3 },
      { id: 'vault-f5', name: '五层', wings: 1 },
      { id: 'vault-top', name: '顶层', wings: 1 },
      { id: 'vault-archive', name: '档案阁', wings: 2 },
      { id: 'vault-starlight', name: '星光沙漠', wings: 3 },
      { id: 'vault-shelter', name: '庇护所', wings: 1 },
      { id: 'vault-crescent', name: '月牙绿洲', wings: 3 },
      { id: 'vault-moomin', name: '姆明', wings: 1 }
    ]
  },
  {
    id: 'eden',
    name: '伊甸',
    wings: 10,
    children: [
      { id: 'eden-storm', name: '暴风眼', hint: '一图 1 + 二图 9', wings: 10 }
    ]
  },
  {
    id: 'nest',
    name: '云巢',
    wings: 2,
    children: [
      { id: 'nest-fleet', name: '巡游舰队', wings: 2 }
    ]
  },
  {
    id: 'memory',
    name: '远古回忆',
    wings: 6,
    children: [
      { id: 'memory-fragment', name: '碎片记忆', wings: 6 }
    ]
  }
]

/** 旧版未拆分的「主图」id 对应的细分小地图列表，用于本机存档平滑迁移。 */
export const LEGACY_SKY_MAP_CHILD_EXPANSIONS: Record<string, readonly string[]> = {
  'prairie-main': [
    'prairie-butterfly',
    'prairie-cave',
    'prairie-bird-nest',
    'prairie-village',
    'prairie-eight-player'
  ],
  'forest-main': [
    'forest-courtyard',
    'forest-brook',
    'forest-boneyard',
    'forest-clearing',
    'forest-cavern',
    'forest-temple'
  ],
  'valley-main': [
    'valley-rink',
    'valley-sliding-race',
    'valley-citadel',
    'valley-flying-race',
    'valley-coliseum',
    'valley-temple'
  ],
  'wasteland-main': [
    'wasteland-bailey',
    'wasteland-one-krill',
    'wasteland-four-krill',
    'wasteland-shipwreck',
    'wasteland-battlefield',
    'wasteland-temple'
  ],
  'vault-main': [
    'vault-f1',
    'vault-f3-f4',
    'vault-f5',
    'vault-top',
    'vault-archive'
  ]
}

/** 全部可勾选的小图，用于把「已跑的 id」还原成名字和翼数。 */
export const SKY_MAP_CHILDREN: SkyMapChild[] = SKY_MAP_GROUPS.flatMap(group => group.children)

const SKY_MAP_CHILD_MAP = new Map(SKY_MAP_CHILDREN.map(child => [child.id, child]))

export function findSkyMapChild (childId: string): SkyMapChild | undefined {
  return SKY_MAP_CHILD_MAP.get(childId)
}

/** 规范化已收集的小图 id：展开旧版未拆分主图 id、过滤失效键并保持去重。 */
export function normalizeSkyMapChildIds (rawIds: unknown): string[] {
  if (!Array.isArray(rawIds)) return []
  const result: string[] = []
  const seen = new Set<string>()

  for (const item of rawIds) {
    if (typeof item !== 'string') continue
    const expanded = LEGACY_SKY_MAP_CHILD_EXPANSIONS[item] ?? [item]
    for (const childId of expanded) {
      if (!seen.has(childId) && SKY_MAP_CHILD_MAP.has(childId)) {
        seen.add(childId)
        result.push(childId)
      }
    }
  }

  return result
}

export function sumSkyMapChildWings (childIds: string[]): number {
  return childIds.reduce((sum, childId) => sum + (SKY_MAP_CHILD_MAP.get(childId)?.wings ?? 0), 0)
}

/** 光遇斗篷翼级（星级）所需光翼阈值：1翼~13翼。 */
export const SKY_WING_LEVEL_THRESHOLDS = [1, 2, 5, 10, 20, 35, 55, 75, 100, 120, 150, 200, 250] as const

export interface SkyWingLevelInfo {
  level: number
  nextLevel: number | null
  nextThreshold: number | null
  missingForNext: number
}

export interface SkyMapChildChangeResult {
  nextIds: string[]
  changedIds: string[]
  deltaWings: number
}

export interface SkyReconcileWingMatch {
  groupId: string
  groupName: string
  child: SkyMapChild
}

/**
 * 计算单个账号批量勾选或取消一批小图后的最终小图集合与净变化翼数。
 * 不会重复加分，也不会误删无关小图。
 */
export function applySkyMapChildChange (
  collectedChildIds: readonly string[],
  targetChildIds: readonly string[],
  collected: boolean
): SkyMapChildChangeResult {
  const validTargets = normalizeSkyMapChildIds(targetChildIds)
  if (validTargets.length === 0) {
    return { nextIds: [...collectedChildIds], changedIds: [], deltaWings: 0 }
  }

  const known = new Set(collectedChildIds)
  if (collected) {
    const changedIds = validTargets.filter(id => !known.has(id))
    if (changedIds.length === 0) {
      return { nextIds: [...collectedChildIds], changedIds: [], deltaWings: 0 }
    }
    return {
      nextIds: [...collectedChildIds, ...changedIds],
      changedIds,
      deltaWings: sumSkyMapChildWings(changedIds)
    }
  }

  const removeSet = new Set(validTargets)
  const changedIds = validTargets.filter(id => known.has(id))
  if (changedIds.length === 0) {
    return { nextIds: [...collectedChildIds], changedIds: [], deltaWings: 0 }
  }
  return {
    nextIds: collectedChildIds.filter(id => !removeSet.has(id)),
    changedIds,
    deltaWings: -sumSkyMapChildWings(changedIds)
  }
}

/**
 * 对账查漏匹配：
 * - diffWings > 0（工具比游戏多，常见于漏拿或掉翼）：从已勾选小图里找正好等于差值的小图；
 * - diffWings < 0（游戏比工具多，常见于忘点勾）：从未跑小图里找正好等于差值的小图；
 * 若传入 preferredGroupId，优先把当前正在跑的大图排在最前面。
 */
export function findReconcileWingMatches (
  collectedChildIds: readonly string[],
  diffWings: number,
  preferredGroupId?: string
): SkyReconcileWingMatch[] {
  if (!Number.isFinite(diffWings) || diffWings === 0) return []
  const needed = Math.abs(Math.round(diffWings))
  const matchCollected = diffWings > 0
  const collectedSet = new Set(collectedChildIds)
  const preferred: SkyReconcileWingMatch[] = []
  const others: SkyReconcileWingMatch[] = []

  for (const group of SKY_MAP_GROUPS) {
    for (const child of group.children) {
      const isCollected = collectedSet.has(child.id)
      if (isCollected !== matchCollected || child.wings !== needed) continue
      const item: SkyReconcileWingMatch = {
        groupId: group.id,
        groupName: group.name,
        child
      }
      if (preferredGroupId && group.id === preferredGroupId) {
        preferred.push(item)
      } else {
        others.push(item)
      }
    }
  }

  return [...preferred, ...others]
}

/** 找到当前带跑账号里第一张还没全部跑完的大地图，便于进页直接定位。 */
export function findFirstIncompleteGroupId (
  accountsCollectedIds: readonly (readonly string[])[]
): string {
  const fallback = SKY_MAP_GROUPS[0]?.id ?? 'dawn'
  if (accountsCollectedIds.length === 0) return fallback
  const collectedSets = accountsCollectedIds.map(ids => new Set(ids))

  for (const group of SKY_MAP_GROUPS) {
    const hasMissing = group.children.some(child =>
      collectedSets.some(set => !set.has(child.id))
    )
    if (hasMissing) return group.id
  }

  return fallback
}

/** 根据当前总光翼数计算斗篷翼级与距下一翼的差值。 */
export function resolveSkyWingLevel (wings: number): SkyWingLevelInfo {
  const safeWings = Math.max(0, Math.floor(wings))
  let level = 0
  for (let index = 0; index < SKY_WING_LEVEL_THRESHOLDS.length; index += 1) {
    if (safeWings >= SKY_WING_LEVEL_THRESHOLDS[index]) {
      level = index + 1
    } else {
      const nextThreshold = SKY_WING_LEVEL_THRESHOLDS[index]
      return {
        level,
        nextLevel: index + 1,
        nextThreshold,
        missingForNext: Math.max(0, nextThreshold - safeWings)
      }
    }
  }
  return {
    level,
    nextLevel: null,
    nextThreshold: null,
    missingForNext: 0
  }
}
