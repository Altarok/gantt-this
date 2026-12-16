import {DateFormatComponent, PositionalCalendarConfig, RuleBasedCalendarConfig} from '../src/data/types/calendar-types'
import {GregorianCalendar} from '../src/data/fallback-calendar'

const formatYMD: DateFormatComponent[] = ['year', 'month', 'day']

export const MockCalendarConfig = {
  link: '' // falsy mock file path
}

export const MockRuleBasedCalendarConfig: RuleBasedCalendarConfig = {
  ...MockCalendarConfig,
  id: 'id',
  name: 'name',
  type: 'rule-based',
  sharedOffset: 0,
  offsetToDayZero: 0,
  delimiter: '.',
  ruleBasedDetails: {
    daysInStandardYear: 365,
    months: [{shortname: 'Jan', name: 'January', days: 31}],
    format: ['year'],
    outputFormat: ['year']
  }
}

export const gregorianConfig: RuleBasedCalendarConfig = {
  ...GregorianCalendar, /* Productive fallback calendar */
  bcSuffix: undefined,
  adSuffix: undefined
}

export const gregorianConfigWithoutYearZero: RuleBasedCalendarConfig = {
  ...MockCalendarConfig,
  id: 'gregorian-natural',
  name: 'Gregorian Calendar',
  displayName: 'Gregorian',
  sharedOffset: 0,
  offsetToDayZero: 0,
  type: 'rule-based',
  delimiter: '-',
  ruleBasedDetails: {
    noYearZero: true, // magic here
    daysInStandardYear: 365,
    leapYearRule: {ruleType: 'gregorian', applyToMonthIndex: 1},
    format: formatYMD,
    outputFormat: formatYMD,
    months: gregorianConfig.ruleBasedDetails.months
  },
  moons: [{offset: 18.2, cycle: 29.53059, color: "orange"}]
}

export const gregorianWithoutMonthsConfig: RuleBasedCalendarConfig = {
  ...MockCalendarConfig,
  id: 'gregorian-no-months',
  name: 'Gregorian Calendar without months',
  sharedOffset: 0,
  offsetToDayZero: 0,
  type: 'rule-based',
  delimiter: '.',
  ruleBasedDetails: {
    daysInStandardYear: 365,
    leapYearRule: {ruleType: 'gregorian'},
    format: ['year', 'day'],
    outputFormat: ['year', 'day'],
    months: []
  }
}

export const shireConfig: RuleBasedCalendarConfig = {
  ...MockCalendarConfig,
  id: 'shire',
  name: 'Shire Reckoning',
  sharedOffset: {year: 0, month: 12, day: 23},
  offsetToDayZero: -8,
  type: 'rule-based',
  delimiter: '-',
  ruleBasedDetails: {
    daysInStandardYear: 365,
    leapYearRule: {
      ruleType: 'interval',
      intervalYears: 4,
      extraDays: 1,
      applyToMonthIndex: 8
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

export const mayanConfig: PositionalCalendarConfig = {
  ...MockCalendarConfig,
  id: 'mayan',
  name: 'Mayan Long Count',
  sharedOffset: {year: -3114, month: 8, day: 11},
  offsetToDayZero: -1_137_507,
  type: 'positional',
  delimiter: '.',
  positionalUnits: [
    {name: 'baktun', days: 144000},
    {name: 'katun', days: 7200},
    {name: 'tun', days: 360},
    {name: 'uinal', days: 20},
    {name: 'kin', days: 1}
  ]
}

export const frenchRevolutionConfig: RuleBasedCalendarConfig = {
  ...MockCalendarConfig,
  id: 'french-revolution',
  name: 'French Revolution',
  sharedOffset: {year: 1792, month: 9, day: 22},
  offsetToDayZero: 654415,
  type: 'rule-based',
  delimiter: '-',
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
