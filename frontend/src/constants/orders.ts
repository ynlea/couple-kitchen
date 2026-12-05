import type { RuntimeOrderStatus } from '../types/order'

export const ORDER_STATUS_LABELS: Record<RuntimeOrderStatus, string> = {
  pending: '待处理',
  cooking: '制作中',
  done: '已完成',
  cancelled: '已取消'
}

export const ORDER_LIST_TABS = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'pending-review', label: '待评价' }
] as const

export type OrderListTabKey = typeof ORDER_LIST_TABS[number]['key']
