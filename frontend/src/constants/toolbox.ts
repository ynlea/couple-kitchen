import type { IconName } from './icons'
import { ANNIVERSARIES_ROUTE, COUPLE_NOTES_ROUTE, HEALTH_CYCLE_ROUTE, JOURNAL_TIMELINE_ROUTE, MEDICINE_CALCULATOR_ROUTE, SHOPPING_LIST_ROUTE, SKY_WINGS_ROUTE } from './navigation'

export interface ToolboxTool {
  key: string
  title: string
  description: string
  icon: IconName
  route?: string
  disabled?: boolean
}

export const TOOLBOX_TOOLS: ToolboxTool[] = [
  {
    key: 'shopping-list',
    title: '家庭买菜清单',
    description: '汇总点单菜谱食材，双人同步勾选不漏买。',
    icon: 'cart',
    route: SHOPPING_LIST_ROUTE
  },
  {
    key: 'medicine-calculator',
    title: '用药计算器',
    description: '估算剩余药量、还能用几天，以及需要补几盒。',
    icon: 'medicine-calculator',
    route: MEDICINE_CALCULATOR_ROUTE
  },
  {
    key: 'health-cycle',
    title: '健康周期',
    description: '记录周期、每日状态、趋势和提醒。',
    icon: 'period-tracker',
    route: HEALTH_CYCLE_ROUTE
  },
  {
    key: 'sky-wings',
    title: '光遇光翼',
    description: '多号跑图记翼、防漏拿。',
    icon: 'star',
    route: SKY_WINGS_ROUTE
  },
  {
    key: 'couple-notes',
    title: '小事备忘录',
    description: '收好共同生活线索，也可以悄悄准备惊喜。',
    icon: 'note',
    route: COUPLE_NOTES_ROUTE
  },
  {
    key: 'couple-timeline',
    title: '我们的时光线',
    description: '把共同点餐、评价和纪念日收进一页手帐。',
    icon: 'heart',
    route: JOURNAL_TIMELINE_ROUTE
  },
  {
    key: 'anniversaries',
    title: '纪念日',
    description: '记住相伴的日子，也期待下一次重要时刻。',
    icon: 'calendar-date',
    route: ANNIVERSARIES_ROUTE
  },
  {
    key: 'more-tools',
    title: '其他小工具',
    description: '以后把临时想到的小工具也放在这里。',
    icon: 'more-tools',
    disabled: true
  }
]
