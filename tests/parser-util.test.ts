import {describe, expect, it} from 'vitest'
import {ParseUtilsRuleBased} from '../src/util/parser-util'
import {createOptions} from './test-utils'
import {TestCalendarConfigs} from './test-configs'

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

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, options, config)).toBe('Mon, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(2, options, config)).toBe('Tue, ')
    })

    it('wraps negative and zero absolute days cleanly', () => {
      const config = defaultCalendarConfig
      const options = createOptions({useFullWeekdayNames: true})

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(0, options, config)).toBe('Sunday, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(-6, options, config)).toBe('Monday, ')
    })

    it('applies weekday offset', () => {
      const config = weekdayCalculationTestConfigs.withWeekdayOffset3

      /* Day 1 no longer a Monday */
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, defaultDateCreationOptions, config)).toBe('Fri, ')
      /* Monday shifts 3 days into the future */
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(4, defaultDateCreationOptions, config)).toBe('Mon, ')
    })

    it('applies offsetToDayZero and weekday offset', () => {
      const config = weekdayCalculationTestConfigs.withWeekdayOffset2AndCalOffset10

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(13, defaultDateCreationOptions, config)).toBe('Mon, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(14, defaultDateCreationOptions, config)).toBe('Tue, ')
    })

    it('falls back to name when short is missing', () => {
      const config = weekdayCalculationTestConfigs.withDaysPartiallyMissingAShortName

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, defaultDateCreationOptions, config)).toBe('First day, ')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(2, defaultDateCreationOptions, config)).toBe('Sec, ')
    })

    it('ignores isEstimate and hideMonths when resolving weekday labels', () => {
      const config = defaultCalendarConfig
      const options = createOptions({isEstimate: true, hideMonths: true})

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, options, config)).toBe('Mon, ')
    })

    it('suppresses output when options hide weekdays or weekdays config is missing', () => {
      const config = defaultCalendarConfig

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, createOptions({hideWeekdays: true}), config)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, createOptions({forceInputFormat: true}), config)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, createOptions({hideDays: true}), config)).toBe('')
      expect(ParseUtilsRuleBased.resolveWeekdayLabel(1, defaultDateCreationOptions, weekdayCalculationTestConfigs.withoutWeekdays)).toBe('')
    })

    it('returns empty string for invalid dayCount, non-finite day, or missing entry', () => {
      const options = defaultDateCreationOptions

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        1, options, weekdayCalculationTestConfigs.withEmptyWeekdayArray)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        Number.NaN, options, defaultCalendarConfig)).toBe('')

      expect(ParseUtilsRuleBased.resolveWeekdayLabel(
        5, options, weekdayCalculationTestConfigs.withInvalidDayCount)).toBe('')
    })
  })
})
