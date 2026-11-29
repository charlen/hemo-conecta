import { describe, expect, it } from 'vitest'
import { addDays, addMonths, formatDatePtBR, isBefore, isIsoDate, latestDate, toIsoDate } from './dates'

describe('dates', () => {
  it('validates ISO dates', () => {
    expect(isIsoDate('2026-02-28')).toBe(true)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('01/12/2026')).toBe(false)
    expect(isIsoDate(20261201)).toBe(false)
  })

  it('adds days across months and years', () => {
    expect(addDays('2026-12-01', 60)).toBe('2027-01-30')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('adds months clamping to the end of the month', () => {
    expect(addMonths('2026-06-15', 12)).toBe('2027-06-15')
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
  })

  it('compares dates', () => {
    expect(isBefore('2026-11-30', '2026-12-01')).toBe(true)
    expect(isBefore('2026-12-01', '2026-12-01')).toBe(false)
  })

  it('converts a local Date to ISO', () => {
    expect(toIsoDate(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01')
  })

  it('formats in pt-BR', () => {
    expect(formatDatePtBR('2027-06-15')).toBe('15 de junho de 2027')
    expect(formatDatePtBR('2027-01-01')).toBe('1 de janeiro de 2027')
  })

  it('latestDate picks the latest date, across months and years', () => {
    expect(latestDate(['2026-12-31', '2027-03-10', '2027-02-01'])).toBe('2027-03-10')
    expect(latestDate(['2027-01-09', '2026-12-31'])).toBe('2027-01-09')
    expect(latestDate(['2026-12-02'])).toBe('2026-12-02')
    expect(latestDate([])).toBeUndefined()
  })
})
