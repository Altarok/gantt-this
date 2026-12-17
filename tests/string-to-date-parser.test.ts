import {describe, expect, it} from 'vitest'
import {DateParser} from '../src/data/parser/string-to-date-parser'
import {CalendarConfig} from '../src/data/types/calendar-types'
import {ParsedDateImpl} from '../src/data/model/event-date'
import {createGanttError} from "./test-utils";
import {createGregorianRuleConfig, createPositionalConfig, TestCalendarConfigs} from "./test-configs"


const fromRawFrontmatter = DateParser.fromRawFrontmatter

const gregorianConfigWithoutYearZero = TestCalendarConfigs.gregorianNaturalWithoutYearZero

describe('DateParser / fromRawFrontmatter', () => {
  // beforeEach(() => {
  //   vi.clearAllMocks()
  //   vi.mocked(isCustomLeapYear).mockReturnValue(false)
  // })

  describe('DateParser export surface', () => {
    it('exposes fromRawFrontmatter and fromCleanDate', () => {
      expect(typeof DateParser.fromRawFrontmatter).toBe('function')
      expect(typeof DateParser.fromCleanDate).toBe('function')
    })
  })

  describe('frontmatter prefixes, suffixes, and options', () => {
    it('parses estimate prefix (~) and attaches isEstimate = true', () => {
      const config = createPositionalConfig()
      const result = fromRawFrontmatter('~2.3.4', config)

      expect(result).toBeInstanceOf(ParsedDateImpl)
      expect(result.isEstimate).toBe(true)
      expect(result.days).toBe(100 + 2 * 100 + 3 * 10 + 4)
    })

    it('extracts repeat rule only when checkForRepetition is enabled', () => {
      const config = createPositionalConfig()

      const ignored = fromRawFrontmatter('1.2.3 repeat every 2 days', config, {
        checkForRepetition: false
      })
      expect(ignored.repeatRule).toBeUndefined()

      const parsed = fromRawFrontmatter('1.2.3 repeat every 2 days', config, {
        checkForRepetition: true
      })
      expect(parsed.repeatRule).toMatchObject({delta: 2, step: 'day'})
    })

    it('extracts time of day only when checkForTimeOfDay is enabled and matches time pattern', () => {
      const config = createPositionalConfig()

      const ignored = fromRawFrontmatter('1.2.3 14:30', config, {
        checkForTimeOfDay: false
      })
      expect(ignored.timeOfDay).toBeUndefined()

      const parsed = fromRawFrontmatter('1.2.3 18:00', config, {
        checkForTimeOfDay: true
      })
      expect(parsed.timeOfDay).toMatchObject({rawInput: '18:00', fractionOfDay: 0.75})
    })

    it('resolves TODAY and TODAY +/- N offsets and clears isEstimate', () => {
      const config = createPositionalConfig({today: 125})

      const todayResult = fromRawFrontmatter('~today', config)
      // expect(DateFormatter.forToday).toHaveBeenCalledWith(125, config)
      expect(todayResult.isEstimate).toBe(false)

      const plusResult = fromRawFrontmatter('today +5', config)
      // expect(DateFormatter.forToday).toHaveBeenCalledWith(130, config)

      const minusResult = fromRawFrontmatter('today -10', config)
      // expect(DateFormatter.forToday).toHaveBeenCalledWith(115, config)

      expect(plusResult).toBeInstanceOf(ParsedDateImpl)
      expect(plusResult.days).toBe(130)
      expect(minusResult).toBeInstanceOf(ParsedDateImpl)
      expect(minusResult.days).toBe(115)
    })
  })

  describe('positional calendar parsing', () => {
    it('parses zero-based positional dates and records unit details', () => {
      const config = createPositionalConfig()
      const result = fromRawFrontmatter('2.3.4', config)

      expect(result.days).toBe(334)
      expect(result.details).toEqual([
        {unit: 'cycle', value: 2},
        {unit: 'ring', value: 3},
        {unit: 'tick', value: 4}
      ])
    })

    it('parses one-based positional dates by subtracting 1 from non-final units for day math', () => {
      const config = createPositionalConfig({
        offsetToDayZero: 0,
        positionalDetails: {oneBased: true, hideLeadingUnits: false, colorAxisDates: false}
      })
      // cycle 2 -> (2 - 1) * 100 = 100; ring 3 -> (3 - 1) * 10 = 20; tick 4 -> 4; total = 124
      const result = fromRawFrontmatter('2.3.4', config)

      expect(result.days).toBe(124)
      expect(result.details).toEqual([
        {unit: 'cycle', value: 2},
        {unit: 'ring', value: 3},
        {unit: 'tick', value: 4}
      ])
    })

    it('expands repeat segments with * notation', () => {
      const config = createPositionalConfig({
        offsetToDayZero: 0,
        positionalUnits: [
          {name: 'u1', days: 100},
          {name: 'u2', days: 10},
          {name: 'u3', days: 1},
          {name: 'u4', days: 1}
        ]
      })
      const result = fromRawFrontmatter('2*3.1.2', config)

      expect(result.details).toEqual([
        {unit: 'u1', value: 3},
        {unit: 'u2', value: 3},
        {unit: 'u3', value: 1},
        {unit: 'u4', value: 2}
      ])
    })

    it('pads trailing dot dates with empty values and final 1', () => {
      const config = createPositionalConfig({
        offsetToDayZero: 0,
        positionalDetails: {oneBased: false, hideLeadingUnits: false, colorAxisDates: false}
      })
      const result = fromRawFrontmatter('2.', config)

      expect(result.details).toEqual([
        {unit: 'cycle', value: 2},
        {unit: 'ring', value: 0},
        {unit: 'tick', value: 1}
      ])
      expect(result.days).toBe(201)
    })

    it('hides leading empty units when hideLeadingUnits is enabled', () => {
      const config = createPositionalConfig({
        offsetToDayZero: 0,
        positionalDetails: {oneBased: false, hideLeadingUnits: true, colorAxisDates: false}
      })
      const result = fromRawFrontmatter('0.0.5', config)

      expect(result.days).toBe(5)
      expect(result.details).toEqual([
        {unit: 'cycle', value: 0},
        {unit: 'ring', value: 0},
        {unit: 'tick', value: 5}
      ])
    })
  })

  describe('rule-based calendar parsing', () => {
    it('parses a standard month/day/year rule-based date', () => {
      const config = createGregorianRuleConfig()
      // Year 2025 -> 2024 prior Gregorian years; Feb (index 1) -> +31 days; day 15 -> +15 days
      const expectedYearDays =
        2024 * 365 + Math.floor(2024 / 4) - Math.floor(2024 / 100) + Math.floor(2024 / 400)
      const result = fromRawFrontmatter('2025-2-15', config)

      expect(result.days).toBe(expectedYearDays + 31 + 15)
      expect(result.details).toEqual([
        {unit: 'year', value: 2025},
        {unit: 'day', value: 15},
        {unit: 'month', value: 2}
      ])
    })

    it('supports ordinal dates when no month component is present in format', () => {
      const config = createGregorianRuleConfig({
        ruleBasedDetails: {
          format: ['year', 'day'],
          outputFormat: ['year', 'day'],
          daysInStandardYear: 365,
          noYearZero: false,
          months: []
        }
      })
      const result = fromRawFrontmatter('5-40', config)

      expect(result.days).toBe(4 * 365 + 40)
      expect(result.details).toEqual([
        {unit: 'year', value: 5},
        {unit: 'day', value: 40}
      ])
    })
  })

  describe('error handling', () => {
    it('throws unparseableDate when raw date is empty', () => {
      const config = createPositionalConfig()
      const expected = createGanttError('unparseableDate', `Can't parse date: ''`)

      expect(() => fromRawFrontmatter('', config)).toThrow(expected)
    })

    it('throws missingCalConfigForDate when config is missing', () => {
      const expected = createGanttError(
        'missingCalConfigForDate',
        `Can't parse date '1.2.3' without calendar config.`
      )

      expect(() => fromRawFrontmatter('1.2.3', undefined)).toThrow(expected)
    })

    it('throws unknownCalendarType for unsupported calendar types', () => {
      const badConfig = {type: 'unknown'} as unknown as CalendarConfig
      const expected = createGanttError(
        'unknownCalendarType',
        `Unknown calendar type: 'unknown'.`
      )

      expect(() => fromRawFrontmatter('1.2.3', badConfig)).toThrow(expected)
    })

    it('throws invalid1BasedPositionalDateContainsZero for a zero in non-final unit of one-based calendar', () => {
      const config = createPositionalConfig({
        positionalDetails: {oneBased: true, hideLeadingUnits: false, colorAxisDates: false}
      })
      const expected = createGanttError(
        'invalid1BasedPositionalDateContainsZero',
        `Can't parse 1-based positional date '0.1.1' containing a zero value.`
      )

      expect(() => fromRawFrontmatter('0.1.1', config)).toThrow(expected)
    })

    it('throws invalidFormatTodayDate for malformed TODAY offset suffix', () => {
      const config = createPositionalConfig({today: Infinity})
      const expected = createGanttError(
        'invalidFormatTodayDate',
        `Can't parse date 'today-foo'. Invalid format.`
      )

      expect(() => fromRawFrontmatter('today-foo', config)).toThrow(expected)
    })

    it('throws illegalYear0InNoY0Cal when year is 0 in a noYearZero calendar', () => {
      const expected = createGanttError('illegalYear0InNoY0Cal', `Can't parse date '0-1-1'. Year 0 invalid when 'noYearZero = true'.`)
      expect(() => fromRawFrontmatter('0-1-1', gregorianConfigWithoutYearZero)).toThrow(expected)
    })
  })
})
