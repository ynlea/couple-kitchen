import { Injectable } from '@nestjs/common'

interface AttemptEntry {
  count: number
  windowStartedAt: number
  lockedUntil?: number
}

/**
 * Process-local attempt counter for login / verification-code lockouts.
 * Suitable for single-instance and local development. Multi-instance
 * deployments should later swap this for Redis-backed storage.
 */
@Injectable()
export class AttemptStore {
  private readonly entries = new Map<string, AttemptEntry>()

  isLocked (key: string, now = Date.now()): boolean {
    const entry = this.entries.get(key)
    if (!entry?.lockedUntil) {
      return false
    }

    if (entry.lockedUntil <= now) {
      this.entries.delete(key)
      return false
    }

    return true
  }

  getRemainingLockMs (key: string, now = Date.now()): number {
    const entry = this.entries.get(key)
    if (!entry?.lockedUntil) {
      return 0
    }

    return Math.max(0, entry.lockedUntil - now)
  }

  recordFailure (
    key: string,
    maxFailures: number,
    lockTtlMs: number,
    windowTtlMs = lockTtlMs,
    now = Date.now()
  ): { locked: boolean, failures: number } {
    const existing = this.entries.get(key)
    if (existing?.lockedUntil && existing.lockedUntil > now) {
      return { locked: true, failures: existing.count }
    }

    if (!existing || existing.windowStartedAt + windowTtlMs <= now) {
      const next: AttemptEntry = {
        count: 1,
        windowStartedAt: now
      }
      this.entries.set(key, next)
      return { locked: false, failures: 1 }
    }

    const failures = existing.count + 1
    if (failures >= maxFailures) {
      const locked: AttemptEntry = {
        count: failures,
        windowStartedAt: existing.windowStartedAt,
        lockedUntil: now + lockTtlMs
      }
      this.entries.set(key, locked)
      return { locked: true, failures }
    }

    existing.count = failures
    this.entries.set(key, existing)
    return { locked: false, failures }
  }

  clear (key: string): void {
    this.entries.delete(key)
  }

  /** Test helper: wipe all counters. */
  clearAll (): void {
    this.entries.clear()
  }
}
