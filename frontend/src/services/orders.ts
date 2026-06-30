import { activeOrder, historyOrders, kitchenOrders } from '../mock/orders'
import type { KitchenStatus } from '../types/order'

export function getActiveOrder () {
  return activeOrder
}

export function getHistoryOrders () {
  return historyOrders
}

export function getKitchenOrders () {
  return kitchenOrders
}

export function getKitchenCounts (): Record<KitchenStatus, number> {
  return {
    pending: kitchenOrders.pending.length,
    cooking: kitchenOrders.cooking.length,
    done: kitchenOrders.done.length
  }
}
