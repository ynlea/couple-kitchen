import assert from 'node:assert/strict'
import test from 'node:test'
import { pickLowestCountGrants } from '../src/utils/subscription-topup-select.ts'
import type { NotificationGrantSummary } from '../src/services/notifications.ts'

test('picks up to three lowest-count non-rejected grants', () => {
  const grants: NotificationGrantSummary[] = [
    { kind: 'anniversary_reminder', templateId: 'a', status: 'accepted', availableCount: 7 },
    { kind: 'health_cycle_reminder', templateId: 'b', status: 'accepted', availableCount: 1 },
    { kind: 'medicine_restock_reminder', templateId: 'c', status: 'rejected', availableCount: 0 },
    { kind: 'couple_note_reminder', templateId: 'd', status: 'accepted', availableCount: 0 },
    { kind: 'work_task_completion', templateId: 'e', status: 'none', availableCount: 0 }
  ]

  assert.deepEqual(
    pickLowestCountGrants(grants).map(item => item.kind),
    ['couple_note_reminder', 'work_task_completion', 'health_cycle_reminder']
  )
})

test('keeps stable kind order when counts tie', () => {
  const grants: NotificationGrantSummary[] = [
    { kind: 'work_task_completion', templateId: 'e', status: 'accepted', availableCount: 2 },
    { kind: 'anniversary_reminder', templateId: 'a', status: 'accepted', availableCount: 2 },
    { kind: 'couple_note_reminder', templateId: 'd', status: 'accepted', availableCount: 2 }
  ]

  assert.deepEqual(
    pickLowestCountGrants(grants, 2).map(item => item.kind),
    ['anniversary_reminder', 'couple_note_reminder']
  )
})
