interface DateParts { year: number; month: number; day: number }

export function getLocalDateKey (date: Date, timezone: string) {
  const parts = getParts(date, timezone)
  return formatKey(parts)
}

export function getWeekStartKey (date: Date, timezone: string) {
  const parts = getParts(date, timezone)
  const calendar = new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
  const mondayOffset = (calendar.getUTCDay() + 6) % 7
  calendar.setUTCDate(calendar.getUTCDate() - mondayOffset)
  return formatKey({ year: calendar.getUTCFullYear(), month: calendar.getUTCMonth() + 1, day: calendar.getUTCDate() })
}

export function addCalendarDays (dateKey: string, days: number) {
  const parts = parseKey(dateKey)
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return formatKey({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() })
}

export function zonedDateStartToUtc (dateKey: string, timezone: string) {
  return zonedDateTimeToUtc(dateKey, '00:00', timezone)
}

export function zonedDateTimeToUtc (dateKey: string, time: string, timezone: string) {
  const target = parseKey(dateKey)
  const match = /^(\d{2}):(\d{2})$/.exec(time)
  if (!match) throw new Error(`Invalid time: ${time}`)
  const hour = Number(match[1])
  const minute = Number(match[2])
  const targetAsUtc = Date.UTC(target.year, target.month - 1, target.day, hour, minute, 0)
  let result = new Date(targetAsUtc)
  for (let iteration = 0; iteration < 2; iteration++) {
    const actual = getPartsWithTime(result, timezone)
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second)
    result = new Date(result.getTime() + targetAsUtc - actualAsUtc)
  }
  return result
}

export function calendarDayDiff (fromKey: string, toKey: string) {
  const from = parseKey(fromKey)
  const to = parseKey(toKey)
  return Math.round((Date.UTC(to.year, to.month - 1, to.day) - Date.UTC(from.year, from.month - 1, from.day)) / 86_400_000)
}

export function yearlyOccurrenceKey (eventDateKey: string, year: number) {
  const event = parseKey(eventDateKey)
  if (event.month === 2 && event.day === 29 && !isLeapYear(year)) return `${year}-02-28`
  return formatKey({ year, month: event.month, day: event.day })
}

export function getDateKeyYear (dateKey: string) { return parseKey(dateKey).year }

function getParts (date: Date, timezone: string): DateParts {
  const parts = getPartsWithTime(date, timezone)
  return { year: parts.year, month: parts.month, day: parts.day }
}

function getPartsWithTime (date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(item => item.type === type)?.value)
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour'), minute: value('minute'), second: value('second') }
}

function parseKey (key: string): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) throw new Error(`Invalid date key: ${key}`)
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

function formatKey (parts: DateParts) {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

function isLeapYear (year: number) { return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) }
