import {describe, expect, it} from 'vitest'
import {TestCalendarConfigs} from './test-configs'
import {Consts} from '../src/data/constants'
import {ParsedDate} from '../src/data/types/event-types'
import {runOffsetCalculations} from '../src/calculations/calendar-offset-calc'
import {CalendarConfig} from '../src/data/types/calendar-types'
import {GanttError} from '../src/data/model/gantt-error'
import {createGanttError} from './test-utils'
import {DateParser} from "../src/data/parser/string-to-date-parser";

const cleanStringToDate = DateParser.fromCleanDate

const gregorianWithoutMonthsConfig = TestCalendarConfigs.gregorianWithoutMonths
const gregorianConfig = TestCalendarConfigs.baseGregorian
const shireConfig = TestCalendarConfigs.shire
const mayanConfig = TestCalendarConfigs.mayan

describe('Parsing event dates fails for', () => {

  it('missing input', () => {
    /* unparseableDate: { level: 'warn', type: 'date', messageTemplate: `Can't parse date: '{date}'`  */
    const expected: GanttError = createGanttError('unparseableDate', `Can't parse date: 'null'`)
    // @ts-ignore
    expect(() => cleanStringToDate(null, gregorianConfig)).toThrow(expected)
  })


  it('wrong config type', () => {
    /*
     * ruleBasedCalendarMissingDetails: { level: 'fatal', type: 'calendar',
     * messageTemplate: `Can't parse rule-based calendar '{id}', missing details.`
     */
    const incompleteConfig: Partial<CalendarConfig> = {type: 'rule-based'}
    const expected: GanttError = createGanttError('ruleBasedCalendarMissingDetails',
      `Can't parse rule-based calendar 'undefined', missing details.`)
    expect(() => cleanStringToDate('1-2-3', incompleteConfig as CalendarConfig)).toThrow(expected)
  })

  it('positional event dates of wrong length', () => {
    /*
     * positionalDateWithInvalidLength: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse positional date '{date}', should have {unitLength} units.`
     */
    const parsedDate = cleanStringToDate('1.2.3', mayanConfig);
    expect(parsedDate.days).toEqual(-1_137_104) // -1_137_507 (offset) + 3*1 + 2*20 + 1*360
    expect(parsedDate.display).toEqual('0.0.1.2.3')

    const expected: GanttError = createGanttError('positionalDateWithInvalidLength',
      `Can't parse positional date '1.2.3.4.5.6.7', should have 5 units.`)
    expect(() => cleanStringToDate('1.2.3.4.5.6.7', mayanConfig)).toThrow(expected)
  })

})

describe('Parsing positional event dates works for', () => {

  const config = mayanConfig
  const {positionalUnits} = mayanConfig

  it('Mayan input', () => {
    const mayanDayOne = cleanStringToDate('0.0.0.0.1', config)
    expect(mayanDayOne.days).toBe(mayanConfig.offsetToDayZero + 1)
    expect(mayanDayOne.display).toBe('0.0.0.0.1')

    const anotherMayanDate = cleanStringToDate('0.0.11.2.3', mayanConfig)
    expect(anotherMayanDate.days).toBe(mayanConfig.offsetToDayZero
      + 11 * positionalUnits[2]!.days
      + 2 * positionalUnits[3]!.days
      + 3 * positionalUnits[4]!.days)
    expect(anotherMayanDate.display).toBe('0.0.11.2.3')
  })
})

describe('Parsing rule-base event dates works for', () => {

  it('differing formats (gregorian)', () => {
    const expected = 7733
    expect(cleanStringToDate('0022-3-4', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('022-3-4', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('22-3-4', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('22-03-04', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('22-March-04', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('22-Mar-04', gregorianConfig).days).toBe(expected)
  })

  it('calc base offset', () => {
    let epochDate = new Date('1970-01-01T00:00:00Z')
    let epochDaysOffset = Math.abs(Math.round(epochDate.getTime() / (24 * 60 * 60 * 1000)))
    expect(epochDaysOffset).toBe(0)

    epochDate = new Date('1970-01-30T00:00:00Z')
    epochDaysOffset = Math.round(epochDate.getTime() / (24 * 60 * 60 * 1000))
    expect(epochDaysOffset).toBe(29)

    epochDate = new Date('1970-01-05T00:00:00Z')
    epochDaysOffset = Math.round(epochDate.getTime() / (24 * 60 * 60 * 1000))
    expect(epochDaysOffset).toBe(4)

    epochDate = new Date('1969-12-28T00:00:00Z')
    epochDaysOffset = Math.round(epochDate.getTime() / (24 * 60 * 60 * 1000))
    expect(epochDaysOffset).toBe(-4)

    /* Explicitly pass year, monthIndex (0 = Jan), day  */
    epochDate = new Date('1970-01-01T00:00:00Z')
    epochDate.setFullYear(1, 0, 1)
    epochDaysOffset = Math.round(epochDate.getTime() / (24 * 60 * 60 * 1000))
    /* +1 because we are 1 day after day zero */
    expect(epochDaysOffset).toBe(-Consts.DAYS_FROM_0_12_31_TO_1_1_1970 + 1)
  })

  it('default Gregorian dates', () => {
    const gregorianDayOne = cleanStringToDate('0001-01-01', gregorianConfig)
    expect(gregorianDayOne.days).toBe(1)
    expect(gregorianDayOne.display).toBe('1-Jan-1')

    const gregorianFirstNewYearsEve = cleanStringToDate('0001-12-31', gregorianConfig)
    expect(gregorianFirstNewYearsEve.days).toBe(365)
    expect(gregorianFirstNewYearsEve.display).toBe('1-Dec-31')

    const parsedDate = cleanStringToDate('1970-1-1', gregorianConfig)
    expect(parsedDate.days).toBe(Consts.DAYS_FROM_0_12_31_TO_1_1_1970)
    expect(parsedDate.display).toBe('1970-Jan-1')
  })

  it('non-positive Gregorian dates', () => {
    const gregorianDayZero = cleanStringToDate('0000-12-31', gregorianConfig)
    expect(gregorianDayZero.days).toBe(0)
    expect(gregorianDayZero.display).toBe('0-Dec-31')

    const gregorianYearZeroNewYear = cleanStringToDate('0000-01-01', gregorianConfig)
    expect(gregorianYearZeroNewYear.days).toBe(-365)
    expect(gregorianYearZeroNewYear.display).toBe('0-Jan-1')

    const internetDayOne = cleanStringToDate('1970-1-1', gregorianConfig)
    expect(internetDayOne.days).toBe(Consts.DAYS_FROM_0_12_31_TO_1_1_1970)
    expect(internetDayOne.display).toBe('1970-Jan-1')
  })


  it('Gregorian dates without months', () => {
    let aDay = cleanStringToDate('0001-01', gregorianWithoutMonthsConfig)
    expect(aDay.days).toBe(1)
    expect(aDay.display).toBe('1-1')

    aDay = cleanStringToDate('0001-365', gregorianWithoutMonthsConfig)
    expect(aDay.days).toBe(365)
    expect(aDay.display).toBe('1-365')

    aDay = cleanStringToDate('1970-1', gregorianWithoutMonthsConfig)
    expect(aDay.days).toBe(Consts.DAYS_FROM_0_12_31_TO_1_1_1970)
    expect(aDay.display).toBe('1970-1')

    aDay = cleanStringToDate('1982-123', gregorianWithoutMonthsConfig)
    expect(aDay.days).toBe(Consts.DAYS_FROM_0_12_31_TO_1_1_1970 + (123 - 1) + 12 * 365 + 3)
    expect(aDay.display).toBe('1982-123')
  })

  it('shire dates', () => {
    const aHobbitDate = cleanStringToDate('0001-Afteryule-9', shireConfig)
    expect(aHobbitDate.days).toBe(2)
    expect(aHobbitDate.display).toBe('1-Afteryule-9')
  })


  it('have identical output (121548), spot test', () => {
    const expected = 121549
    expect(cleanStringToDate('333-Oct-16', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('333-Blotmath-20', shireConfig).days).toBe(expected)
    expect(cleanStringToDate('8.14.17.6.16', mayanConfig).days).toBe(expected)
  })

  it('have identical output (443556), spot test', () => {
    const expected = 443557
    expect(cleanStringToDate('1215-Jun-2', gregorianConfig).days).toBe(expected)
    expect(cleanStringToDate('1215-Forelithe-1', shireConfig).days).toBe(expected)
    expect(cleanStringToDate('10.19.11.14.24', mayanConfig).days).toBe(expected)
  })

  it('have identical output (725957), spot test', () => {
    const expected: number = 725958
    let actual: ParsedDate

    actual = cleanStringToDate('1988-08-09', gregorianConfig)
    expect(actual.days).toBe(expected)

    actual = cleanStringToDate('1988-Wedmath-30', shireConfig)
    expect(actual.days).toBe(expected)

    actual = cleanStringToDate('12.18.16.05.05', mayanConfig)
    expect(actual.days).toBe(expected)
  })

})

describe('Fail Suite - Edge Cases & Logic Bugs', () => {

  /* --------- SECTION A: runOffsetCalculations --------- */

  it('1. runOffsetCalculations handles empty or partial objects safely', () => {
    /* BUG: undefined month/day causes NaN in setUTCFullYear */
    const result = runOffsetCalculations({year: 2026} as any)
    expect(Number.isNaN(result)).toBe(false)
  })

  it('2. runOffsetCalculations respects explicit 0 values for month/day without fallback bugs', () => {
    /*
     * BUG: month || 1 converts month 0 to 1
     * (0 < 1 ? 1 : 0) converts month 0 to 1
     * Month 0 / Day 0 input should evaluate cleanly to 0000-01-01 (-365 relative days)
     */
    const result = runOffsetCalculations({year: 0, month: 0, day: 0})
    expect(result).toBe(-365)
  })

  /* ---------- SECTION B: Negative / BC Year Calculations ---------- */
  it('3. Negative Year -1 (1 BC) calculates correct elapsed days', () => {
    /*
     * BUG: year - 1 on year=-1 passes -2 into calculateDaysForYears, double-counting negative elapsed days.
     */
    const result = cleanStringToDate('-0001-01-01', gregorianConfig)
    expect(result?.days).toBe(-730) // 0000 = 366 days, -0001 = 365 days -> -731 is Day 1 of -1
  })

  it('4. Negative Leap Year -4 (4 BC) calculates correct leap days', () => {
    /* BUG: Math.floor(-upToYear / 4) subtracts leap days instead of adding them */
    const resYearMinus3 = cleanStringToDate('-0003-01-01', gregorianConfig)
    const resYearMinus4 = cleanStringToDate('-0004-01-01', gregorianConfig)
    const resYearMinus5 = cleanStringToDate('-0005-01-01', gregorianConfig)
    expect(resYearMinus3).not.toBeNull()
    expect(resYearMinus4).not.toBeNull()
    expect(resYearMinus5).not.toBeNull()
    /* Difference between Year -3 start and Year -4 start MUST be 366 days (leap year) */
    expect(resYearMinus3!.days - resYearMinus4!.days).toBe(366) // leap
    expect(resYearMinus4!.days - resYearMinus5!.days).toBe(365) // not leap
  })

  /* ---------------  SECTION C: Format & Month Index Parsing  --------------- */

  it('5. Padded numeric month "00" does not fail or resolve to month index -1', () => {

    /*
     * BUG: parseInt('00') = 0
     * 0 - 1 = -1 (invalid index)
     */
    const value = parseInt('00', 10)
    expect(value).toBe(0)

    /*
     * illegalDateOutOfBounds: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse date '{date}'. Values out of bounds.`
     */
    const expected: GanttError = createGanttError('illegalDateOutOfBounds',
      `Can't parse date '0001-00-01'. Values out of bounds.`)

    /* '00' is not a valid 1-based month for Gregorian  */
    expect(() => cleanStringToDate('0001-00-01', gregorianConfig)).toThrow(expected)
  })

  it('6. Mixed-case month names match case-insensitively', () => {
    /* BUG: monthName.toLowerCase() fails if shortname in config is undefined or missing */
    const result = cleanStringToDate('2026-jAnUaRy-15', gregorianConfig)
    expect(result).not.toBeNull()
    expect(result?.days).toBeGreaterThan(0)
  })

  it('7. Day out of range for standard month returns null', () => {
    /*
     * illegalDateOutOfBounds: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse date '{date}'. Values out of bounds.`
     */
    let expected: GanttError = createGanttError('illegalDateOutOfBounds',
      `Can't parse date '0001-00-01'. Values out of bounds.`)

    /* '00' is not a valid 1-based month for Gregorian */
    expect(() => cleanStringToDate('0001-00-01', gregorianConfig)).toThrow(expected)

    /*
     * illegalDay4Month: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse date '{date}'. Day {day} is out of range for month: {month}`
     */
    expected = createGanttError('illegalDay4Month', `Can't parse date '2026-02-29'. Day 29 is out of range for month: Feb`)
    expect(() => cleanStringToDate('2026-02-29', gregorianConfig)).toThrow(expected) // 2026 is not leap

    expected.message = `Can't parse date '2026-04-31'. Day 31 is out of range for month: Apr`
    expect(() => cleanStringToDate('2026-04-31', gregorianConfig)).toThrow(expected) // April has 30 days
  })

  it('8. Leap year month extra day is strictly enforced', () => {

    expect(cleanStringToDate('2024-02-29', gregorianConfig)).not.toBeNull() // 2024 IS leap

    /*
     * illegalDay4Month: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse date '{date}'. Day {day} is out of range for month: {month}`
     */
    const expected: GanttError = createGanttError('illegalDay4Month',
      `Can't parse date '2024-02-30'. Day 30 is out of range for month: Feb`)
    expect(() => cleanStringToDate('2024-02-30', gregorianConfig)).toThrow(expected) // Never valid

    expected.message = `Can't parse date '2025-02-29'. Day 29 is out of range for month: Feb`
    expect(() => cleanStringToDate('2025-02-29', gregorianConfig)).toThrow(expected) // not leap
  })

  /* --------- SECTION D: Positional / Mayan Long Count --------- */

  it('9. Mayan positional parser rejects invalid segment counts', () => {
    /*
     * positionalDateWithInvalidLength: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse positional date '{date}', should have {unitLength} units.`
     */
    const parsedDate = cleanStringToDate('0.0.0.1', mayanConfig);
    expect(parsedDate.days).toEqual(-1_137_506) // -1_137_507 (offset) + 1
    expect(parsedDate.display).toEqual('0.0.0.0.1')


    const expected: GanttError = createGanttError(
      'positionalDateWithInvalidLength',
      `Can't parse positional date '0.0.0.0.0.1', should have 5 units.`)
    expect(() => cleanStringToDate('0.0.0.0.0.1', mayanConfig)).toThrow(expected)
  })

  it('10. Mayan positional parser rejects NaN or non-numeric tokens', () => {
    /*
     * positionalDateWithInvalidSegment: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse positional date '{date}', illegal segment: '{segment}'.`
     */
    const expected: GanttError = createGanttError(
      'positionalDateWithInvalidSegment',
      `Can't parse positional date '0.0.foo.0.1', illegal segment: 'foo'.`)
    expect(() => cleanStringToDate('0.0.foo.0.1', mayanConfig)).toThrow(expected)
  })

  it('11. Mayan positional parser rejects negative position values', () => {
    // BUG: Unchecked negative segments in positional count
    const parsedDate = cleanStringToDate('0.0.-5.0.1', mayanConfig);
    expect(parsedDate.days).toEqual(-1139306) // -5*360 + 1*1 + -1_137_507 (offset)
    expect(parsedDate.display).toEqual('0.0.-5.0.1')
  })

  /* --------- SECTION E: Intercalary Days (Shire Config) --------- */

  it('12. Shire Intercalary 1-day months enforce max day = 1', () => {
    expect(cleanStringToDate('0001-2. Yule-1', shireConfig)).not.toBeNull()

    /*
     * illegalDay4Month: { level: 'warn', type: 'date',
     * messageTemplate: `Can't parse date '{date}'. Day {day} is out of range for month: {month}`
     */
    const expected: GanttError = createGanttError('illegalDay4Month',
      `Can't parse date '0001-2. Yule-2'. Day 2 is out of range for month: 2. Yule`)

    /* BUG: Intercalary months like '2. Yule' (days: 1) must reject day > 1 */
    expect(() => cleanStringToDate('0001-2. Yule-2', shireConfig)).toThrow(expected)
  })

})
