// 光遇光翼统计的静态数据表：数值与线上「光翼助手」保持一致，不要随意调整。
export const SKY_WINGS_STORAGE_KEY = 'sky-wings:v1'

/** 重生门自带的那 1 个翼，已经算在基础翼里，不能再勾选。 */
export const SKY_WINGS_REBIRTH_WING = 1

/** 跑满一轮可增加的翼数（七大图 118 + 云巢 2 + 远古回忆 6 - 基础 1）。 */
export const SKY_WINGS_ROUND_CAPACITY = 125

export type SkyMapChild = {
  id: string
  name: string
  wings: number
}

export type SkyMapGroup = {
  id: string
  name: string
  wings: number
  children: SkyMapChild[]
}

/** 大地图分组，云巢和远古回忆各自单独一组。 */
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
      { id: 'prairie-main', name: '主图', wings: 13 },
      { id: 'prairie-sanctuary', name: '圣岛', wings: 8 },
      { id: 'prairie-peak', name: '云峰', wings: 3 }
    ]
  },
  {
    id: 'forest',
    name: '雨林',
    wings: 21,
    children: [
      { id: 'forest-main', name: '主图', wings: 16 },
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
      { id: 'valley-main', name: '主图', wings: 11 },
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
      { id: 'wasteland-main', name: '主图', wings: 14 },
      { id: 'wasteland-ark', name: '方舟', wings: 2 },
      { id: 'wasteland-abyss', name: '潜海季', wings: 2 }
    ]
  },
  {
    id: 'vault',
    name: '禁阁',
    wings: 16,
    children: [
      { id: 'vault-main', name: '主图', wings: 8 },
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
      { id: 'eden-storm', name: '暴风眼', wings: 10 }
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

/** 全部可勾选的小图，用于把「已跑的 id」还原成名字和翼数。 */
export const SKY_MAP_CHILDREN: SkyMapChild[] = SKY_MAP_GROUPS.flatMap(group => group.children)

const SKY_MAP_CHILD_MAP = new Map(SKY_MAP_CHILDREN.map(child => [child.id, child]))

export function findSkyMapChild (childId: string): SkyMapChild | undefined {
  return SKY_MAP_CHILD_MAP.get(childId)
}

export function sumSkyMapChildWings (childIds: string[]): number {
  return childIds.reduce((sum, childId) => sum + (SKY_MAP_CHILD_MAP.get(childId)?.wings ?? 0), 0)
}
