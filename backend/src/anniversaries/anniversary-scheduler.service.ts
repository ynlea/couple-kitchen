/**
 * @deprecated Reminder scheduling moved to Redis + BullMQ (backend/src/reminders).
 * Kept as a thin re-export surface so historical imports fail loudly if revived.
 */
export class AnniversarySchedulerService {
  constructor () {
    throw new Error('AnniversarySchedulerService was replaced by RemindersModule (BullMQ).')
  }
}
