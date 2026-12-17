import {describe, expect, it} from 'vitest'
import {parseDaysToPositionalDateString} from '../src/calculations/day-to-positional-date-parser'
import {PositionalCalendarConfig} from '../src/data/types/calendar-types'
import {MockCalendarConfig} from './test-configs'
import {DateCreationOptions} from "../src/calculations/date-to-string-patser";
import {DateParser} from "../src/data/parser/string-to-date-parser";

const DefaultOptions: DateCreationOptions = {
  forceInputFormat: false, useFullWeekdayNames: false, isEstimate: false,
  hideDays: false, hideMonths: false, hideWeekdays: false,
}

function nrToDate(days: number, config: PositionalCalendarConfig) {
  return parseDaysToPositionalDateString(days, config, DefaultOptions)
}

const dateToNr = DateParser.fromCleanDate

const zotaranZeroBasedConfig: PositionalCalendarConfig = {
  ...MockCalendarConfig, id: 'zotaran', name: 'Zotaran Calendar',
  sharedOffset: 0,
  offsetToDayZero: 0,
  type: 'positional',
  delimiter: '.',
  positionalUnits: [
    {name: 'oniriririr', days: 6561},
    {name: 'oniririr', days: 729},
    {name: 'onirir', days: 81},
    {name: 'onir', days: 9},
    {name: 'on', days: 1}
  ]
}

const zotaranZeroBasedConfigWithoutLeadingZeros: PositionalCalendarConfig = {
  ...MockCalendarConfig, id: 'zotaran', name: 'Zotaran Calendar',
  sharedOffset: 0,
  offsetToDayZero: 0,
  type: 'positional',
  delimiter: '.',
  positionalDetails: {
    hideLeadingUnits: true
  },
  positionalUnits: [
    {name: 'oniriririr', days: 6561},
    {name: 'oniririr', days: 729},
    {name: 'onirir', days: 81},
    {name: 'onir', days: 9},
    {name: 'on', days: 1}
  ]
}

const zotaranOneBasedConfig: PositionalCalendarConfig = {
  ...MockCalendarConfig, id: 'zotaran-no-zero', name: 'Zotaran Calendar without zero',
  sharedOffset: 0,
  offsetToDayZero: 0,
  type: 'positional',
  positionalDetails: {
    oneBased: true
  },
  delimiter: '.',
  positionalUnits: [
    {name: 'oniriririr', days: 6561},
    {name: 'oniririr', days: 729},
    {name: 'onirir', days: 81},
    {name: 'onir', days: 9},
    {name: 'on', days: 1}
  ]
}


describe('parsing of Positional CalendarConfig with zero-based dates', () => {

  const c = zotaranZeroBasedConfig

  it('parses absolute date 0.0.0.0.0 correctly -> 0', () => {
    const date = dateToNr('0.0.0.0.0', c)
    expect(date.days).toBe(0)
    expect(date.display).toBe('0.0.0.0.0')
  })
  it('parses absolute date 0.0.0.0.1 correctly -> 1', () => {
    const date = dateToNr('0.0.0.0.1', c)
    expect(date.days).toBe(1)
    expect(date.display).toBe('0.0.0.0.1')
  })
  it('parses absolute date 0.0.0.1.0 correctly -> 9', () => {
    const date = dateToNr('0.0.0.1.0', c)
    expect(date.days).toBe(9)
    expect(date.display).toBe('0.0.0.1.0')
  })
  it('parses absolute date 0.0.0.1.1 correctly -> 10', () => {
    const date = dateToNr('0.0.0.1.1', c)
    expect(date.days).toBe(10)
    expect(date.display).toBe('0.0.0.1.1')
  })
  it('parses absolute date 0.0.1.1.0 correctly -> 90', () => {
    const date = dateToNr('0.0.1.1.0', c)
    expect(date.days).toBe(90)
    expect(date.display).toBe('0.0.1.1.0')
  })
})

describe('parsing of Positional CalendarConfig with zero-based dates and hiding leading zeros', () => {

  const c = zotaranZeroBasedConfigWithoutLeadingZeros

  it('parses absolute date 0.0.0.0.0 correctly -> 0', () => {
    const date = dateToNr('0.0.0.0.0', c)
    expect(date.days).toBe(0)
    expect(date.display).toBe('0')
  })
  it('parses absolute date 0.0.0.0.1 correctly -> 1', () => {
    const date = dateToNr('0.0.0.0.1', c)
    expect(date.days).toBe(1)
    expect(date.display).toBe('1')
  })
  it('parses absolute date 0.0.0.1.0 correctly -> 9', () => {
    const date = dateToNr('0.0.0.1.0', c)
    expect(date.days).toBe(9)
    expect(date.display).toBe('1.0')
  })
  it('parses absolute date 0.0.0.1.1 correctly -> 10', () => {
    const date = dateToNr('0.0.0.1.1', c)
    expect(date.days).toBe(10)
    expect(date.display).toBe('1.1')
  })
  it('parses absolute date 0.0.1.1.0 correctly -> 90', () => {
    const date = dateToNr('0.0.1.1.0', c)
    expect(date.days).toBe(90)
    expect(date.display).toBe('1.1.0')
  })
})

describe('parseDateWithPositionalConfig one-based dates', () => {

  const c = zotaranOneBasedConfig

  it('parses absolute date 1.1.1.1.1 correctly -> 1', () => {
    const date = dateToNr('1.1.1.1.1', c)
    expect(date.days).toBe(1)
    expect(date.display).toBe('1.1.1.1.1')
  })
  it('parses absolute date 1.1.1.2.1 correctly -> 10', () => {
    const date = dateToNr('1.1.1.2.1', c)
    expect(date.days).toBe(10)
    expect(date.display).toBe('1.1.1.2.1')
  })
  it('parses absolute date 1.1.2.2.1 correctly -> 91', () => {
    const date = dateToNr('1.1.2.2.1', c)
    expect(date.days).toBe(91)
    expect(date.display).toBe('1.1.2.2.1')
  })
})

describe('parsing of Day to Date with zero-based Config', () => {

  const c = zotaranZeroBasedConfig

  it('parses absolute day 1 correctly    1 -> 0.0.0.0.1', () => expect(nrToDate(1, c)).toBe('0.0.0.0.1'))
  it('parses interval start correctly    9 -> 0.0.0.1.0', () => expect(nrToDate(9, c)).toBe('0.0.0.1.0'))
  it('parses interval start correctly   81 -> 0.0.1.0.0', () => expect(nrToDate(81, c)).toBe('0.0.1.0.0'))
  it('parses interval start correctly  729 -> 0.1.0.0.0', () => expect(nrToDate(729, c)).toBe('0.1.0.0.0'))
  it('parses interval start correctly 6561 -> 1.0.0.0.0', () => expect(nrToDate(6561, c)).toBe('1.0.0.0.0'))

})

describe('parsing of Day to Date with zero-based Config (omitting leading zeros)', () => {

  const c = zotaranZeroBasedConfigWithoutLeadingZeros

  it('parses absolute day 1 correctly    1 ->         1', () => expect(nrToDate(1, c)).toBe('1'))
  it('parses interval start correctly    9 ->       1.0', () => expect(nrToDate(9, c)).toBe('1.0'))
  it('parses interval start correctly   81 ->     1.0.0', () => expect(nrToDate(81, c)).toBe('1.0.0'))
  it('parses interval start correctly  729 ->   1.0.0.0', () => expect(nrToDate(729, c)).toBe('1.0.0.0'))
  it('parses interval start correctly 6561 -> 1.0.0.0.0', () => expect(nrToDate(6561, c)).toBe('1.0.0.0.0'))

})

describe('parsing of Day to Date with one-based Config', () => {

  const c = zotaranOneBasedConfig

  // it('parses absolute day -1 correctly -> -1.1.1.1.1', () => expect(nrToDate(-1, c)).toBe('-1.1.1.1.1'))
  // it('parses zero correctly 0 -> 1.1.1.1.0', () => expect(nrToDate(0, c)).toBe('1.1.1.1.0'))
  it('parses absolute day 1 correctly    1 -> 1.1.1.1.1', () => expect(nrToDate(1, c)).toBe('1.1.1.1.1'))
  it('parses interval start correctly    2 -> 1.1.1.1.2', () => expect(nrToDate(2, c)).toBe('1.1.1.1.2'))
  it('parses interval start correctly    9 -> 1.1.1.1.9', () => expect(nrToDate(9, c)).toBe('1.1.1.1.9'))
  it('parses interval start correctly   10 -> 1.1.1.2.1', () => expect(nrToDate(10, c)).toBe('1.1.1.2.1'))
  it('parses interval start correctly   81 -> 1.1.1.9.9', () => expect(nrToDate(81, c)).toBe('1.1.1.9.9'))
  it('parses interval start correctly   82 -> 1.1.2.1.1', () => expect(nrToDate(82, c)).toBe('1.1.2.1.1'))
  it('parses interval start correctly  729 -> 1.1.9.9.9', () => expect(nrToDate(729, c)).toBe('1.1.9.9.9'))
  it('parses interval start correctly  730 -> 1.2.1.1.1', () => expect(nrToDate(730, c)).toBe('1.2.1.1.1'))
  it('parses interval start correctly 6561 -> 1.9.9.9.9', () => expect(nrToDate(6561, c)).toBe('1.9.9.9.9'))

})

describe('parsing of Day to Date with one-based Config (omitting leading zeros)', () => {

  const c = zotaranOneBasedConfig

  it('parses absolute day 1 correctly    1 ->       1', () => expect(nrToDate(1, c)).toBe('1.1.1.1.1'))
  it('parses interval start correctly    2 ->       2', () => expect(nrToDate(2, c)).toBe('1.1.1.1.2'))
  it('parses interval start correctly    9 ->       9', () => expect(nrToDate(9, c)).toBe('1.1.1.1.9'))
  it('parses interval start correctly   10 ->     2.1', () => expect(nrToDate(10, c)).toBe('1.1.1.2.1'))
  it('parses interval start correctly   81 ->     9.9', () => expect(nrToDate(81, c)).toBe('1.1.1.9.9'))
  it('parses interval start correctly   82 ->   2.1.1', () => expect(nrToDate(82, c)).toBe('1.1.2.1.1'))
  it('parses interval start correctly  729 ->   9.9.9', () => expect(nrToDate(729, c)).toBe('1.1.9.9.9'))
  it('parses interval start correctly  730 -> 2.1.1.1', () => expect(nrToDate(730, c)).toBe('1.2.1.1.1'))
  it('parses interval start correctly 6561 -> 9.9.9.9', () => expect(nrToDate(6561, c)).toBe('1.9.9.9.9'))

})
