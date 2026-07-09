import type { IconName } from './icons'
import { HEALTH_CYCLE_ROUTE, MEDICINE_CALCULATOR_ROUTE } from './navigation'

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
    key: 'medicine-calculator',
    title: '用药计算器',
    description: '估算剩余药量、还能用几天，以及需要补几盒。',
    icon: 'medicine-calculator',
    route: MEDICINE_CALCULATOR_ROUTE
  },
  {
    key: 'period-tracker',
    title: '经期记录器',
    description: '记录周期、每日状态、趋势和提醒。',
    icon: 'period-tracker',
    route: HEALTH_CYCLE_ROUTE
  },
  {
    key: 'more-tools',
    title: '其他小工具',
    description: '以后把临时想到的小工具也放在这里。',
    icon: 'more-tools',
    disabled: true
  }
]
