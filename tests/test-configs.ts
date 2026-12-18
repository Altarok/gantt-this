import {DateFormatComponent, PositionalCalendarConfig, RuleBasedCalendarConfig} from '../src/data/types/calendar-types'
import {GregorianCalendar} from '../src/data/fallback-calendar'

const formatYMD: DateFormatComponent[] = ['year', 'month', 'day']

/** BaseCalendarConfig mock. */
const baseMock = {
  id: 'mock-id',
  name: 'mock-name',
  displayName: 'mock-display-name',
  sharedOffset: 0,
  offsetToDayZero: 0,
  today: 0,
  delimiter: '-',
  link: ''
}

const baseRuleBasedCalendarMock: RuleBasedCalendarConfig = {
  ...baseMock,
  type: 'rule-based',
  ruleBasedDetails: {
    daysInStandardYear: 100,
    noYearZero: false,
    leapYearRule: undefined,
    months: [],
    format: formatYMD,
    outputFormat: formatYMD
  },
}

const basePositionalCalendarMock: PositionalCalendarConfig = {
  ...baseMock,
  type: 'positional',
  delimiter: '.',
  positionalUnits: [],
  positionalDetails: {
    oneBased: false,
    hideLeadingUnits: false,
    colorAxisDates: false
  }
}

const gregorianWithoutMonths: RuleBasedCalendarConfig = {
  ...baseRuleBasedCalendarMock,
  ruleBasedDetails: {
    ...GregorianCalendar.ruleBasedDetails,
    months: [],
    format: ['year', 'day'],
    outputFormat: ['year', 'day']
  }
}

/**
 * Gregorian with months
 */
const baseGregorian: RuleBasedCalendarConfig = {
  ...baseRuleBasedCalendarMock,
  ruleBasedDetails: GregorianCalendar.ruleBasedDetails
}


const gregorianNaturalWithoutYearZero: RuleBasedCalendarConfig = {
  ...baseGregorian,
  ruleBasedDetails: {
    ...baseGregorian.ruleBasedDetails,
    noYearZero: true
  }
}

/**
 * Add default time-of-day to gregorian base calendar.
 * Format: `HH:mm:ss`
 */
const gregorianWithTimeOfDay: RuleBasedCalendarConfig = {
  ...baseGregorian,
  timeOfDay: [
    {unit: 'hour', count: 24, names: []},
    {unit: 'minute', count: 60, names: []},
    {unit: 'second', count: 60, names: []}
  ]
}

/**
 * Add default time-of-day to gregorian base calendar.
 * Format: `HH:mm:ss`
 */
const fullGregorian: RuleBasedCalendarConfig = {
  ...gregorianWithTimeOfDay,
  ruleBasedDetails: {
    ...gregorianWithTimeOfDay.ruleBasedDetails,
    format: ['year', 'month', 'day'],
    outputFormat: ['day', 'month', 'year']
  },
  weekdays: {
    dayCount: 7,
    offset: 0,
    days: [
      {short: 'Mon', name: 'Monday'},
      {short: 'Tue', name: 'Tuesday'},
      {short: 'Wed', name: 'Wednesday'},
      {short: 'Thu', name: 'Thursday'},
      {short: 'Fri', name: 'Friday'},
      {short: 'Sat', name: 'Saturday'},
      {short: 'Sun', name: 'Sunday'}
    ]
  },
  bcSuffix: 'BCE',
  adSuffix: 'CE'
}


/**
 * Add custom time-of-day to gregorian base calendar.
 * Format: `HH:mm:ss`
 */
const gregorianWithCustomTimeOfDay: RuleBasedCalendarConfig = {
  ...baseGregorian,
  timeOfDay: [
    {unit: 'bell', count: 10, names: []},
    {unit: 'chime', count: 20, names: []}
  ]
}

/**
 * Tolkien's Hobbit calendar
 */
const shire: RuleBasedCalendarConfig = {
  ...baseRuleBasedCalendarMock,
  sharedOffset: {year: 0, month: 12, day: 23},
  offsetToDayZero: -8,
  ruleBasedDetails: {
    daysInStandardYear: 365,
    leapYearRule: {
      ruleType: 'interval', intervalYears: 4, extraDays: 1, applyToMonthIndex: 8
    },
    format: formatYMD,
    outputFormat: formatYMD,
    months: [
      {name: '2. Yule', days: 1, isIntercalary: true},
      {name: 'Afteryule', days: 30},
      {name: 'Solmath', days: 30},
      {name: 'Rethe', days: 30},
      {name: 'Astron', days: 30},
      {name: 'Thrimidge', days: 30},
      {name: 'Forelithe', days: 30},
      {name: '1. Lithe', days: 1, isIntercalary: true},
      {name: 'Midyear', days: 1, isIntercalary: true},
      {name: '2. Lithe', days: 1, isIntercalary: true},
      {name: 'Wedmath', days: 30},
      {name: 'Halimath', days: 30},
      {name: 'Winterfilth', days: 30},
      {name: 'Blotmath', days: 30},
      {name: 'Foreyule', days: 30},
      {name: '1. Yule', days: 1, isIntercalary: true}
    ]
  }
}

/**
 * Tolkien's Hobbit calendar, without year zero
 */
const shireNoYearZero: RuleBasedCalendarConfig = {
  ...shire, ruleBasedDetails: {
    ...shire.ruleBasedDetails, noYearZero: true,
  }
}

const mayan: PositionalCalendarConfig = {
  ...basePositionalCalendarMock,
  sharedOffset: {year: -3114, month: 8, day: 11},
  offsetToDayZero: -1_137_507,
  positionalUnits: [
    {name: 'baktun', days: 144000},
    {name: 'katun', days: 7200},
    {name: 'tun', days: 360},
    {name: 'uinal', days: 20},
    {name: 'kin', days: 1}
  ]
}

const frenchRevolution: RuleBasedCalendarConfig = {
  ...baseRuleBasedCalendarMock,
  sharedOffset: {year: 1792, month: 9, day: 22},
  offsetToDayZero: 654415,
  ruleBasedDetails: {
    daysInStandardYear: 365,
    leapYearRule: {ruleType: 'gregorian', applyToMonthIndex: 12},
    format: formatYMD,
    outputFormat: formatYMD,
    months: [
      {name: 'Vendémiaire', days: 30},
      {name: 'Brumaire', days: 30},
      {name: 'Frimaire', days: 30},
      {name: 'Nivôse', days: 30},
      {name: 'Pluviôse', days: 30},
      {name: 'Ventôse', days: 30},
      {name: 'Germinal', days: 30},
      {name: 'Floréal', days: 30},
      {name: 'Prairial', days: 30},
      {name: 'Messidor', days: 30},
      {name: 'Thermidor', days: 30},
      {name: 'Fructidor', days: 30},
      {name: 'leap_days', days: 5, isIntercalary: true}
    ]
  }
}

/**
 * Zotaran: Basic positional calendar, created by @Rhosus.
 */
const zotaranZeroBased: PositionalCalendarConfig = {
  ...basePositionalCalendarMock,
  positionalUnits: [
    {name: 'oniriririr', days: 6561},
    {name: 'oniririr', days: 729},
    {name: 'onirir', days: 81},
    {name: 'onir', days: 9},
    {name: 'on', days: 1}
  ]
}

const zotaranZeroBasedWithoutLeadingZeros: PositionalCalendarConfig = {
  ...zotaranZeroBased, positionalDetails: {...zotaranZeroBased.positionalDetails!, hideLeadingUnits: true}
}

const zotaranOneBased: PositionalCalendarConfig = {
  ...zotaranZeroBased, positionalDetails: {...zotaranZeroBased.positionalDetails!, oneBased: true}
}

const sciFi: RuleBasedCalendarConfig = {
  ...baseRuleBasedCalendarMock,
  sharedOffset: {year: 2024, month: 1, day: 1}, // Year 1 = 2024 (Leap Year)
  ruleBasedDetails: {
    daysInStandardYear: 365,
    noYearZero: true,
    leapYearRule: {ruleType: 'gregorian'},
    months: [],
    format: formatYMD,
    outputFormat: formatYMD
  }
}

/**
 * Multiple moon calculation calendar configurations.
 */
const moonCalculationTestConfigs = {
  withoutMoons: baseGregorian,
  withInvalidCycle: {...baseGregorian, moons: [{cycle: NaN, offset: 0}]},
  withInvalidOffset: {...baseGregorian, moons: [{cycle: 10, offset: NaN}]},
  withSmallCycle_10: {...baseGregorian, moons: [{cycle: 10, offset: 0, color: '#ff0000'}]},
  withMediumCycle_20: {...baseGregorian, moons: [{cycle: 20, offset: 0, color: '#ff0000'}]}
}

/**
 * Multiple moon calculation calendar configurations.
 */
const weekdayCalculationTestConfigs = {
  realWorldWeekdays: fullGregorian,
  withoutWeekdays: {...fullGregorian, weekdays: undefined},
  withInvalidBcAndAdSuffixes: {...fullGregorian, bcSuffix: '', adSuffix: undefined},
  withEmptyWeekdayArray: {...fullGregorian, weekdays: {dayCount: 0, offset: 0, days: []}},
  withInvalidDayCount: {...fullGregorian, weekdays: {dayCount: 7, offset: 0, days: [{name: 'OnlyOne'}]}},
  withDaysPartiallyMissingAShortName: {
    ...fullGregorian,
    weekdays: {dayCount: 2, offset: 0, days: [{name: 'First day'}, {name: 'Second day', short: 'Sec'}]}

  },
  withWeekdayOffset3: {...fullGregorian, weekdays: {...fullGregorian.weekdays!, offset: 3}},
  withWeekdayOffset2AndCalOffset10: {
    ...fullGregorian, offsetToDayZero: 10, weekdays: {...fullGregorian.weekdays!, offset: 2}
  },
}

export const TestCalendarConfigs = {
  /** Base rule-based  CalendarConfig mock */
  baseRuleBasedCalendarMock, // no months in this one
  /** Base positional CalendarConfig mock */
  basePositionalCalendarMock,

  /** Gregorian calendars. */
  gregorianWithoutMonths, // edge case
  baseGregorian, // adds months
  gregorianWithTimeOfDay, // adds time-of-day
  gregorianWithCustomTimeOfDay, // adds custom time-of-day
  gregorianNaturalWithoutYearZero, // natural time-measuring without year zero
  fullGregorian, // includes time-of-day and weekdays

  sciFi,

  shire,
  shireNoYearZero,

  frenchRevolution,

  mayan,

  /** Zotaran: Basic positional calendar, created by @Rhosus. */
  zotaranZeroBased,
  /** Zotaran: 1-based. */
  zotaranOneBased,
  /** Zotaran: hides leading zeros */
  zotaranZeroBasedWithoutLeadingZeros,

  /** Record containing multiple moon calculation calendar configurations. */
  moonCalculationTestConfigs,

  /** Record containing multiple weekday calculation calendar configurations. */
  weekdayCalculationTestConfigs
}

export function getModifiableBullshitConfig(): RuleBasedCalendarConfig {
  return {
    ...baseRuleBasedCalendarMock,
    delimiter: '',
    ruleBasedDetails: {
      daysInStandardYear: 365,
      noYearZero: false,
      leapYearRule: {ruleType: 'gregorian'},
      months: [],
      format: formatYMD,
      outputFormat: formatYMD
    }
  }
}

export function createPositionalConfig(overrides: Partial<PositionalCalendarConfig> = {}): PositionalCalendarConfig {
  return {
    ...basePositionalCalendarMock,
    offsetToDayZero: 100,
    today: 150,
    positionalUnits: [
      {name: 'cycle', days: 100, color: '#111111'},
      {name: 'ring', days: 10, color: '#222222'},
      {name: 'tick', days: 1, color: '#333333'}
    ],
    timeOfDay: [
      {unit: 'hour', count: 24, names: []},
      {unit: 'minute', count: 60, names: []},
      {unit: 'second', count: 60, names: []}
    ],
    ...overrides
  }
}

export function createGregorianRuleConfig(overrides: Partial<RuleBasedCalendarConfig> = {}): RuleBasedCalendarConfig {
  return {
    ...fullGregorian,
    ...overrides
  }
}
