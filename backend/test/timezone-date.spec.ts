import { addCalendarDays, calendarDayDiff, getLocalDateKey, getWeekStartKey, yearlyOccurrenceKey, zonedDateStartToUtc } from '../src/common/utils/timezone-date'

describe('household timezone calendar utilities', () => {
  it('uses the household date across a UTC boundary', () => {
    expect(getLocalDateKey(new Date('2026-07-12T16:30:00.000Z'), 'Asia/Shanghai')).toBe('2026-07-13')
    expect(getWeekStartKey(new Date('2026-07-12T16:30:00.000Z'), 'Asia/Shanghai')).toBe('2026-07-13')
  })

  it('creates a stable Monday-to-Monday weekly window', () => {
    const start = getWeekStartKey(new Date('2026-07-15T04:00:00.000Z'), 'Asia/Shanghai')
    expect(start).toBe('2026-07-13')
    expect(addCalendarDays(start, 7)).toBe('2026-07-20')
    expect(zonedDateStartToUtc(start, 'Asia/Shanghai').toISOString()).toBe('2026-07-12T16:00:00.000Z')
  })

  it('handles cross-year day differences and leap-day yearly occurrences', () => {
    expect(calendarDayDiff('2026-12-31', '2027-01-01')).toBe(1)
    expect(yearlyOccurrenceKey('2024-02-29', 2026)).toBe('2026-02-28')
    expect(yearlyOccurrenceKey('2024-02-29', 2028)).toBe('2028-02-29')
  })
})
