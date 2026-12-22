import {describe, expect, it} from 'vitest'
import {ParseUtilsRuleBased, sortDateElementsInOrder} from '../src/util/parser-util'
import {createOptions} from './test-utils'
import {TestCalendarConfigs} from './test-configs'
import {DateFormatComponent, RuleBasedDetails} from "../src/data/types/calendar-types";
import {Sign} from "../src/data/types/types";

const weekdayCalculationTestConfigs = TestCalendarConfigs.weekdayCalculationTestConfigs
const defaultCalendarConfig = weekdayCalculationTestConfigs.realWorldWeekdays
const defaultDateCreationOptions = createOptions()


describe('ParseUtilsRuleBased', () => {
  describe('getEpochSuffix', () => {
    it('returns BCE suffix for values less than 1 and CE for 1 or greater', () => {
      const config = defaultCalendarConfig

      expect(ParseUtilsRuleBased.getEpochSuffix(-500, config)).toBe(' BCE')
      expect(ParseUtilsRuleBased.getEpochSuffix(0, config)).toBe(' BCE')
      expect(ParseUtilsRuleBased.getEpochSuffix(1, config)).toBe(' CE')
      expect(ParseUtilsRuleBased.getEpochSuffix(2026, config)).toBe(' CE')
    })

    it('returns empty string when matching suffix is empty or undefined', () => {
      const config = weekdayCalculationTestConfigs.withInvalidBcAndAdSuffixes

      expect(ParseUtilsRuleBased.getEpochSuffix(-10, config)).toBe('')
      expect(ParseUtilsRuleBased.getEpochSuffix(10, config)).toBe('')
    })

    it('returns empty string for non-finite values', () => {
      const config = defaultCalendarConfig

      expect(ParseUtilsRuleBased.getEpochSuffix(Number.NaN, config)).toBe('')
      expect(ParseUtilsRuleBased.getEpochSuffix(Number.POSITIVE_INFINITY, config)).toBe('')
      expect(ParseUtilsRuleBased.getEpochSuffix(Number.NEGATIVE_INFINITY, config)).toBe('')
    })
  })

  describe('getDateFormat', () => {
    it('returns outputFormat by default and format when forceInputFormat is true', () => {
      const config = defaultCalendarConfig


      const options = defaultDateCreationOptions
      const optionsWithInputFormat = createOptions({forceInputFormat: true})

      expect(ParseUtilsRuleBased.getDateFormat(options, config)).toEqual(['day', 'month', 'year'])
      expect(ParseUtilsRuleBased.getDateFormat(optionsWithInputFormat, config)
      ).toEqual(['year', 'month', 'day'])
    })
  })

  describe('resolveWeekdayLabel', () => {
    it('returns formatted short weekday prefix by default', () => {
      const config = defaultCalendarConfig
      const options = defaultDateCreationOptions

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(options, config, 1)).toBe('Mon, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(options, config, 2)).toBe('Tue, ')
    })

    it('wraps negative and zero absolute days cleanly', () => {
      const config = defaultCalendarConfig
      const options = createOptions({useFullWeekdayNames: true})

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(options, config, 0)).toBe('Sunday, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(options, config, -6)).toBe('Monday, ')
    })

    it('applies weekday offset', () => {
      const config = weekdayCalculationTestConfigs.withWeekdayOffset3

      /* Day 1 no longer a Monday */
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 1)).toBe('Fri, ')
      /* Monday shifts 3 days into the future */
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 4)).toBe('Mon, ')
    })

    it('applies offsetToDayZero and weekday offset', () => {
      const config = weekdayCalculationTestConfigs.withWeekdayOffset2AndCalOffset10

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 13)).toBe('Mon, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 14)).toBe('Tue, ')
    })

    it('falls back to name when short is missing', () => {
      const config = weekdayCalculationTestConfigs.withDaysPartiallyMissingAShortName

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 1)).toBe('First day, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, config, 2)).toBe('Sec, ')
    })

    it('ignores isEstimate and hideMonths when resolving weekday labels', () => {
      const config = defaultCalendarConfig
      const options = createOptions({isEstimate: true, hideMonths: true})

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(options, config, 1)).toBe('Mon, ')
    })

    it('suppresses output when options hide weekdays or weekdays config is missing', () => {
      const config = defaultCalendarConfig

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(createOptions({hideWeekdays: true}), config, 1)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(createOptions({forceInputFormat: true}), config, 1)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(createOptions({hideDays: true}), config, 1)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(defaultDateCreationOptions, weekdayCalculationTestConfigs.withoutWeekdays, 1)).toBe('')
    })

    it('returns empty string for invalid dayCount, non-finite day, or missing entry', () => {
      const options = defaultDateCreationOptions

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        options, weekdayCalculationTestConfigs.withEmptyWeekdayArray, 1)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        options, defaultCalendarConfig, Number.NaN)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        options, weekdayCalculationTestConfigs.withInvalidDayCount, 5)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        options, defaultCalendarConfig)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        options, defaultCalendarConfig, undefined)).toBe('')
    })
  })
})

describe('sortDateElementsInOrder', () => {
  it('formats year, month, and day in the requested order', () => {
    const format: DateFormatComponent[] = ['day', 'month', 'year']

    const result = sortDateElementsInOrder(
      format,
      {year: 42, sign: '+' as Sign},
      createOptions(),
      'March',
      7
    )

    expect(result).toEqual(['07', 'March', '0042'])
  })

  it('hides month and day when hide flags are set unless forceInputFormat is true', () => {
    const format: DateFormatComponent[] = ['year', 'month', 'day']

    expect(
      sortDateElementsInOrder(
        format,
        {year: 2026, sign: '+' as Sign},
        createOptions({hideMonths: true, hideDays: true}),
        'May',
        9
      )
    ).toEqual(['2026', '', ''])

    expect(
      sortDateElementsInOrder(
        format,
        {year: 2026, sign: '+' as Sign},
        createOptions({forceInputFormat: true, hideMonths: true, hideDays: true}),
        'May',
        9
      )
    ).toEqual(['2026', 'May', '09'])
  })

  it('returns empty strings for missing month/day or intercalary components', () => {
    const format: DateFormatComponent[] = ['year', 'intercalary', 'month', 'day']

    const result = sortDateElementsInOrder(
      format,
      {year: 1, sign: '+' as Sign},
      createOptions()
    )

    expect(result).toEqual(['0001', '', '', ''])
  })
})

describe('createDate', () => {

  it('joins weekday prefix, sign, non-empty formatted parts, and epoch suffix', () => {
    const options = createOptions()
    const calConfig = TestCalendarConfigs.fullGregorian

    const result = ParseUtilsRuleBased.createDate(options, calConfig, 3,
      ' CE', {year: 1420, sign: ''}, 'Apr', 21)

    expect(result).toBe('Wed, 21-Apr-1420 CE')
  })

  it('includes sign when epochSuffix is empty and filters out empty components', () => {
    const options = createOptions({hideMonths: true})
    const calConfig = TestCalendarConfigs.fullGregorian

    const result = ParseUtilsRuleBased.createDate(options, calConfig, -500,
      '', {year: 2, sign: '-'}, 'January', 5)

    expect(result).toBe('Thu, -05-0002')
  })

  it('omits sign when epochSuffix is non-empty', () => {
    const options = createOptions({forceInputFormat: true})
    const calConfig = TestCalendarConfigs.gregorianWithoutMonths

    const result = ParseUtilsRuleBased.createDate(
      options,
      calConfig,
      -500,
      ' BCE',
      {year: 2, sign: '-'},
      undefined,
      15
    )

    expect(result).toBe('0002-15 BCE')
  })
})


describe('resolveMonthLabel', () => {
  it('returns undefined when hideMonths is true or monthIndex is undefined', () => {
    const details = TestCalendarConfigs.shire.ruleBasedDetails

    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions({hideMonths: true}), details, 1)).toBeUndefined()
    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions(), details, undefined)).toBeUndefined()
  })

  it('prefers shortname over name when available', () => {
    const details: RuleBasedDetails = {
      ...TestCalendarConfigs.baseGregorian.ruleBasedDetails,
      months: [
        {name: 'January', shortname: 'Jan', days: 31},
        {name: 'February', days: 28}
      ]
    }

    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions(), details, 1)).toBe('Jan')
    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions(), details, 2)).toBe('February')
  })

  it('falls back to zero-padded monthIndex when month definition or names are missing', () => {
    const emptyMonthsDetails = TestCalendarConfigs.gregorianWithoutMonths.ruleBasedDetails

    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions(), emptyMonthsDetails, 3)).toBe('03')
    expect(ParseUtilsRuleBased.resolveMonthLabel(createOptions(), emptyMonthsDetails, 12)).toBe('12')
  })
})
