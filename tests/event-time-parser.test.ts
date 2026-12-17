import {describe, expect, it} from 'vitest'
import {CalendarConfig} from '../src/data/types/calendar-types'
import {TimeOfDayImpl} from '../src/data/model/event-time'
import {GanttError} from '../src/data/model/gantt-error'
import {createGanttError} from './test-utils'
// import {TestConfigWithCustomTimeOfDay, TestConfigWithRealTimeOfDay} from './test-configs'
import {TimeParser} from "../src/data/parser/event-time-parser";
import {TestCalendarConfigs} from "./test-configs";

const parseTimeOfDay = TimeParser.fromRawInput
const config = TestCalendarConfigs.gregorianWithTimeOfDay
const customTimeConfig = TestCalendarConfigs.gregorianWithCustomTimeOfDay

describe('parseTimeOfDay', () => {

  describe('valid parsing and fraction calculations', () => {
    it('parses midnight (00:00:00) into zero day fraction', () => {
      const result = parseTimeOfDay('00:00:00', config)

      expect(result).toBeInstanceOf(TimeOfDayImpl)
      expect(result.rawInput).toBe('00:00:00')
      expect(result.fractionOfDay).toBe(0)
      expect(result.timeOfDayFractions).toEqual([
        {nominator: 0, denominator: 24},
        {nominator: 0, denominator: 60},
        {nominator: 0, denominator: 60}
      ])
    })

    it('parses half-day (12:00:00) into 0.5 day fraction', () => {
      const result = parseTimeOfDay('12:00:00', config)

      expect(result.fractionOfDay).toBeCloseTo(0.5, 12)
      expect(result.timeOfDayFractions).toEqual([
        {nominator: 12, denominator: 24},
        {nominator: 0, denominator: 60},
        {nominator: 0, denominator: 60}
      ])
    })

    it('accumulates nested unit fractions across multi-level segments', () => {
      // 6 / 24 = 0.25
      // 30 / 60 * (1 / 24) = 0.5 / 24 = 1 / 48
      // 0 / 60 * ... = 0
      const expectedFraction = 6 / 24 + 30 / 60 / 24 + 0 / 60 / 60 / 24
      const result = parseTimeOfDay('6:30:0', config)

      expect(result.fractionOfDay).toBeCloseTo(expectedFraction, 12)
      expect(result.timeOfDayFractions).toEqual([
        {nominator: 6, denominator: 24},
        {nominator: 30, denominator: 60},
        {nominator: 0, denominator: 60}
      ])
    })

    it('supports partial input with fewer segments than configured units', () => {
      const result = parseTimeOfDay('6', config)

      expect(result.fractionOfDay).toBeCloseTo(0.25, 12)
      expect(result.timeOfDayFractions).toEqual([{nominator: 6, denominator: 24}])
    })

    it('ignores extra segments beyond the configured timeOfDay length', () => {
      const result = parseTimeOfDay('5:10:99:99', customTimeConfig)

      expect(result.fractionOfDay).toBeCloseTo(5 / 10 + 10 / 20 / 10, 12)
      expect(result.timeOfDayFractions).toEqual([
        {nominator: 5, denominator: 10},
        {nominator: 10, denominator: 20}
      ])
    })

    it('filters out empty segments from leading, trailing, or repeated colons', () => {
      const result = parseTimeOfDay(':6::30:', config)

      expect(result.fractionOfDay).toBeCloseTo(6 / 24 + 30 / 60 / 24, 12)
      expect(result.timeOfDayFractions).toEqual([
        {nominator: 6, denominator: 24},
        {nominator: 30, denominator: 60}
      ])
    })

    it('allows segment values equal to the unit count boundary', () => {
      const result = parseTimeOfDay('24:0:0', config)

      expect(result.fractionOfDay).toBe(1)
      expect(result.timeOfDayFractions[0]).toEqual({nominator: 24, denominator: 24})
    })
  })

  describe('error handling', () => {
    it('throws timeOfDayInvalidFormat when input is undefined or empty', () => {
      const expected: GanttError = createGanttError('timeOfDayInvalidFormat',
        `Can't parse time of day 'undefined'.`)
      expect(() => parseTimeOfDay(undefined, config)).toThrow(expected)

      expected.message = `Can't parse time of day ''.`
      expect(() => parseTimeOfDay('', config)).toThrow(expected)
    })

    it('throws timeOfDayInvalidFormat when input contains only empty colon segments', () => {
      const expected: GanttError = createGanttError('timeOfDayInvalidFormat',
        `Can't parse time of day ':::'.`)
      expect(() => parseTimeOfDay(':::', config)).toThrow(expected)
    })

    it('throws timeOfDayMissingCalConfigForDate when calendarConfig or timeOfDay is missing', () => {
      const expected: GanttError = createGanttError('timeOfDayMissingCalConfigForDate',
        `Can't parse time of day '12:00' without calendar config.`)
      expect(() => parseTimeOfDay('12:00', undefined)).toThrow(expected)

      const emptyConfig = {} as CalendarConfig
      expect(() => parseTimeOfDay('12:00', emptyConfig)).toThrow(expected)
    })

    it('throws timeOfDayInvalidSegment when a segment is not a valid number', () => {
      const expected: GanttError = createGanttError('timeOfDayInvalidSegment',
        `Can't parse time of day '12:abc:00'. Invalid segment 'abc'.`)
      expect(() => parseTimeOfDay('12:abc:00', config)).toThrow(expected)
    })

    it('throws timeOfDaySegmentOutOfBounds when a segment is negative or exceeds count', () => {
      const expected: GanttError = createGanttError('timeOfDaySegmentOutOfBounds',
        `Can't parse time of day '-1:00:00'. Segment '-1' out of bounds.`)
      expect(() => parseTimeOfDay('-1:00:00', config)).toThrow(expected)

      expected.message = `Can't parse time of day '25:00:00'. Segment '25' out of bounds.`
      expect(() => parseTimeOfDay('25:00:00', config)).toThrow(expected)
    })

    it('throws timeOfDayOutOfBounds when the segment sum exceeds 1', () => {
      const expected: GanttError = createGanttError('timeOfDayOutOfBounds',
        `Can't parse time of day '24:50'. Time out of bounds.`)
      expect(() => parseTimeOfDay('24:50', config)).toThrow(expected)
    })

    it('throws timeOfDayInvalidConfig when a timeOfDay entry is undefined', () => {
      const sparseConfig = { // TODO remove
        timeOfDay: [undefined, {name: 'minutes', count: 60}]
      } as unknown as CalendarConfig

      const expected: GanttError = createGanttError('timeOfDayInvalidConfig',
        `Can't parse time of day '1:30'. Invalid calendar config.`)
      expect(() => parseTimeOfDay('1:30', sparseConfig)).toThrow(expected)
    })
  })
})

