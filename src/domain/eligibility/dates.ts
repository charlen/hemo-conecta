/**
 * Pure calendar helpers working on ISO dates (`YYYY-MM-DD`).
 * No time zones involved: all arithmetic is done on UTC calendar days.
 */
export type IsoDate = string

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false
  const m = ISO_RE.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

function toUtc(iso: IsoDate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fromUtc(date: Date): IsoDate {
  return date.toISOString().slice(0, 10)
}

/** Local calendar date of a JS Date, as ISO. */
export function toIsoDate(date: Date): IsoDate {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = toUtc(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return fromUtc(date)
}

/** Adds calendar months, clamping to the last day of the target month (31/01 + 1 month = 28 or 29/02). */
export function addMonths(iso: IsoDate, months: number): IsoDate {
  const [y, m, d] = iso.split('-').map(Number)
  const targetMonthIndex = m - 1 + months
  const lastDay = new Date(Date.UTC(y, targetMonthIndex + 1, 0)).getUTCDate()
  return fromUtc(new Date(Date.UTC(y, targetMonthIndex, Math.min(d, lastDay))))
}

/** True when `a` is strictly before `b`. ISO strings compare lexicographically. */
export function isBefore(a: IsoDate, b: IsoDate): boolean {
  return a < b
}

/** e.g. "15 de junho de 2027" */
export function formatDatePtBR(iso: IsoDate): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(toUtc(iso))
}

/** Latest of the given dates, or undefined for an empty list. */
export function latestDate(dates: readonly IsoDate[]): IsoDate | undefined {
  return dates.reduce<IsoDate | undefined>((latest, d) => (latest === undefined || isBefore(latest, d) ? d : latest), undefined)
}
