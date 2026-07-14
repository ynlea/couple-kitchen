import type { NotificationGrantSummary, NotificationKind } from '../services/notifications'

const ALL_TOPUP_KINDS: NotificationKind[] = [
  'anniversary_reminder',
  'health_cycle_reminder',
  'medicine_restock_reminder',
  'couple_note_reminder',
  'work_task_completion'
]

export const TOPUP_BATCH_SIZE = 3

export function pickLowestCountGrants (
  grants: NotificationGrantSummary[],
  limit = TOPUP_BATCH_SIZE
): NotificationGrantSummary[] {
  return [...grants]
    .filter(item => item.templateId && item.status !== 'rejected')
    .sort((left, right) => {
      if (left.availableCount !== right.availableCount) {
        return left.availableCount - right.availableCount
      }
      return ALL_TOPUP_KINDS.indexOf(left.kind) - ALL_TOPUP_KINDS.indexOf(right.kind)
    })
    .slice(0, limit)
}
