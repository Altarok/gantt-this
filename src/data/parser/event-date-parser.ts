import {ParsedDate, RepeatRule, TimeOfDay} from '../types/event-types'
import {createRepeatRule} from '../../util/recurring-events'
import {DateFormatter} from '../../calculations/dates'
import {TimeParser} from './event-time-parser'
import {
  CalendarConfig,
  PositionalCalendarConfig,
  RuleBasedCalendarConfig,
  RuleBasedDetails
} from '../types/calendar-types'
import {throwGanttError} from '../model/gantt-error'
import {ParsedDateImpl} from '../model/event-date'
import {isCustomLeapYear} from '../../calculations/leap-year-calc'
import {splitOnce} from '../../util/string-utils'

/*
 * TODO add test
 */

const TODAY = 'today'
const TODAY_SUFFIX_PATTERN = /^[+-][1-9]\d*$/

type DateParseOptions = {
  checkForRepetition: boolean
  checkForTimeOfDay: boolean
}

/** Parses any dates (in string format) to {@link ParsedDate} objects. */
export const DateParser = {
  /** Parse raw frontmatter date. Includes repetitions, time of day and more.*/
  fromRawFrontmatter,
  /** Parse raw frontmatter date. Includes repetitions, time of day and more.*/
  fromCleanDate
}

/**
 * Splits given raw date input at `' repeat '` and tries to parse the part after as repetition rule.
 * @param date
 * @param config
 */
function extractAndParseRepeatRule(date: string, config: CalendarConfig): { date: string, rule?: RepeatRule } {
  if (!date.includes(' repeat ')) return {date} /* fast-fail */

  const parts = splitOnce(date, ' repeat ')
  const suffix = parts.right
  const rule = suffix ? createRepeatRule(suffix.trim(), config) : undefined
  return {date: parts.left, rule}
}

function extractAndIgnoreRepeatRule(date: string): string {
  if (!date.includes(' repeat ')) return date /* fast-fail */
  const parts = splitOnce(date, ' repeat ')
  return parts.left
}


/**
 * Splits given raw date input at `' '` and tries to parse the part after as time of day.
 * @param date
 * @param config
 */
function extractAndParseTimeOfDay(date: string, config: CalendarConfig): { date: string, time?: TimeOfDay } {
  if (!date.includes(' ')) return {date} /* fast-fail */

  const parts = splitOnce(date, ' ')
  if (parts.left && parts.right && /^\d+(:\d+)*$/.test(parts.right)) {
    const timeOfDay = TimeParser.fromRawInput(parts.right, config)
    /* Actually found time of day ? */
    return {date: parts.left, time: timeOfDay} /* OK */
  }
  return {date} /* slow-fail */
}

function extractAndIgnoreTimeOfDay(date: string): string {
  if (!date.includes(' ')) return date /* fast-fail */
  const parts = splitOnce(date, ' ')

  if (parts.left && parts.right && /^\d+(:\d+)*$/.test(parts.right)) {
    return parts.left /* Actually found time of day ? Return rest */
  }

  return date /* slow-fail */
}

/**
 * Parses raw string input from event files to date metadata.
 * Done once per loaded event, ___not during runtime___.
 *
 * @throws GanttError on fail - 3/3 checked!
 * @return a new {@link ParsedDate}
 */
export function fromRawFrontmatter(rawFrontmatterDate: string,
                                   config: CalendarConfig | undefined,
                                   partialOptions: Partial<DateParseOptions> = {}): ParsedDate {
  const options = mergeOptions(partialOptions)

  let rawDate = rawFrontmatterDate

  if (!rawDate) throwGanttError('unparseableDate', {date: rawDate})
  if (!config) throwGanttError('missingCalConfigForDate', {date: rawDate})

  /*
   * 1.: Remove estimate prefix
   */
  let isEstimate = false
  if (rawDate.startsWith('~')) {
    isEstimate = true
    rawDate = rawDate.slice(1)
  }

  /*
   * 2.: Remove date suffix defining the repetition rule
   */
  let repeatRule: RepeatRule | undefined = undefined
  if (options.checkForRepetition) {
    const dateAndRule = extractAndParseRepeatRule(rawDate, config)
    rawDate = dateAndRule.date
    repeatRule = dateAndRule.rule
  } else {
    rawDate = extractAndIgnoreRepeatRule(rawDate)
  }

  /*
   * 3.: Parse time of day
   */
  let timeOfDay: TimeOfDay | undefined
  if (options.checkForTimeOfDay) {
    const dateAndTimeOfDay = extractAndParseTimeOfDay(rawDate, config)
    rawDate = dateAndTimeOfDay.date
    timeOfDay = dateAndTimeOfDay.time
  } else {
    rawDate = extractAndIgnoreTimeOfDay(rawDate)
  }

  /*
   * 4.: If the remainder of the raw date input equals `'TODAY'`, it still has to be manually parsed to a valid date.
   * For this, the runtime method `createAxisDate` is used once.
   */
  let cleanInput: string
  if (rawDate.startsWith(TODAY)) {
    isEstimate = false
    cleanInput = parseTodayToReadableDate(rawDate.trim(), config)
  } else {
    cleanInput = rawDate.trim()
  }

  const parsedDate = fromCleanDate(cleanInput, config)

  if (parsedDate) {
    parsedDate.repeatRule = repeatRule
    parsedDate.isEstimate = isEstimate
    parsedDate.timeOfDay = timeOfDay
  }

  return parsedDate
}


/**
 * Calculate 'today' as absolute integer value (days since DayZero)
 * @param date trimmed input, starts with 'TODAY'
 * @param config
 */
function parseTodayToReadableDate(date: string, config: CalendarConfig): string {
  if (!config.today) throwGanttError('missingTodayDate', {date, id: config.id})

  let absoluteDay = config.today

  if (date.trim().length > TODAY.length) {
    const suffix = date.slice(TODAY.length).trim()
    if (TODAY_SUFFIX_PATTERN.test(suffix)) absoluteDay += Number(suffix)
    else throwGanttError('invalidFormatTodayDate', {date})
  }

  /* pass calculated day count into description generator */
  return DateFormatter.forToday(absoluteDay, config)
}


/**
 * Parse raw date (in string representation) to an absolute number of days.
 * Also caches date part elements in order.
 *
 * @throws GanttError on fail - 4/4 checked
 */
function fromCleanDate(cleanInput: string, config: CalendarConfig): ParsedDate {
  const {type} = config
  switch (type) {
    case 'positional':
      return parseDateWithPositionalConfig(cleanInput, config)
    case 'rule-based':
      return parseDateWithRuleBasedConfig(cleanInput, config)
    default:
      throwGanttError('unknownCalendarType', {type})
  }
}

/**
 * Parse _positional_ event date.
 *
 * @throws GanttError - if date has invalid segment, delimiter, or length
 */
function parseDateWithPositionalConfig(date: string,
                                       calendarConfig: PositionalCalendarConfig): ParsedDate {
  const {delimiter} = calendarConfig
  const units = calendarConfig.positionalUnits ?? []
  const hideLeadingUnit = calendarConfig.positionalDetails?.hideLeadingUnits ?? false
  const oneBased = calendarConfig.positionalDetails?.oneBased ?? false
  const emptyValue = oneBased ? '1' : '0'

  /*
   * Split date input, includes; parse 7*5 as seven fives in a row (5.5.5.5.5.5.5)
   *
   * TODO refactor AI-assisted hell of a code snippet
   */
  let segments = date.split(delimiter).map((s) => s.trim()).flatMap((segment: string) => {
    if (!/^(\d+)\*(\d+)$/.test(segment)) return [segment]
    const ms = segment.split('*')
    if (ms.length < 2) return [segment]
    const times = parseInt(ms[0]!, 10)
    if (times < 1 || times > units.length) throwGanttError('positionalDateWithInvalidSegment', {date, segment})
    return new Array<string>(times).fill(ms[1]!)
  })
  /*
   * If date ends on a delimiter, the last part is an empty string.
   * In this case fill it up with default empty values.
   */
  const padTrailing = segments.length > 1 && segments[segments.length - 1] === ''
  if (padTrailing) {
    segments.pop()
    while (segments.length > 0 && segments.length < units.length - 1) segments.push(emptyValue)
    if (segments.length < units.length) segments.push('1')
  }

  if (segments.length === 0 || units.length === 0 || segments.length > units.length)
    throwGanttError('positionalDateWithInvalidLength', {date, unitLength: units.length})

  if (segments.length < units.length) {
    const padding = new Array<string>(units.length - segments.length).fill(emptyValue)
    segments = [...padding, ...segments]
  }

  let totalDays = 0

  const details: { unit: string, value: number }[] = []

  for (let i = 0; i < units.length; i++) {
    const segment = segments[i]
    if (!segment || Number.isNaN(Number(segment)))
      throwGanttError('positionalDateWithInvalidSegment', {date, segment: String(segment)})
    let count = Number(segment)
    details.push({unit: units[i]!.name, value: count})
    if (i < units.length - 1 && oneBased) {
      /*
       * Magic here: If 1-based, reduce all numbers (except the last one) by 1 for absolute day calculation
       */
      if (count < 1) throwGanttError('invalid1BasedPositionalDateContainsZero', {date})
      count--
    }
    totalDays += count * units[i]!.days
  }

  let displaySegments = segments
  if (hideLeadingUnit) {
    let start = 0
    while (start < segments.length - 1 && segments[start] === emptyValue) start++
    displaySegments = segments.slice(start)
  }

  return new ParsedDateImpl(calendarConfig.offsetToDayZero + totalDays, details, displaySegments.join(delimiter))
}

/**
 * Parse _rule-based_ event date.
 *
 * @throws GanttError - if date has invalid segment, delimiter, or length
 */
function parseDateWithRuleBasedConfig(date: string,
                                      calendarConfig: RuleBasedCalendarConfig): ParsedDate {
  const {delimiter, ruleBasedDetails: calendarDetails} = calendarConfig
  if (!date) throwGanttError('unparseableDate', {date}) /* Should not happen, this method handles exactly that */
  if (!calendarDetails) throwGanttError('ruleBasedCalendarMissingDetails', {id: calendarConfig.id}) /* Should not happen, this method handles exactly that */

  /*
   * The delimiter often is '-'. Since this also stands for a negative year value, we need a workaround here.
   */
  let yearMultiplicator = 1
  let input = date
  if (delimiter === '-' && input.startsWith(delimiter)) {
    input = input.slice(1)
    yearMultiplicator = -1
  }

  const parts = input.split(delimiter).map(p => p.trim())
  const format = calendarDetails.format

  /* Dynamically extract values based on the configuration format mapping */
  let year = 1
  let day = 1
  let monthName: string | number | null = null

  const details: { unit: string, value: number }[] = []

  for (let i = 0; i < format.length; i++) {
    const componentType = format[i]
    const partValue = parts[i]
    if (!partValue) break

    if (componentType === 'year') {
      year = parseInt(partValue, 10) * yearMultiplicator
      details.push({unit: 'year', value: year})
    } else if (componentType === 'day') {
      day = parseInt(partValue, 10)
      details.push({unit: 'day', value: day})
    } else if (componentType === 'month') {
      monthName = /^\d+$/.exec(partValue) ? parseInt(partValue, 10) : partValue
    }
  }

  const noYearZero = calendarDetails.noYearZero
  if (noYearZero === true) {
    if (year === 0) throwGanttError('illegalYear0InNoY0Cal', {date})
    if (year < 0) year = year + 1
  }
  const daysFromYears = calculateDaysForYears(year - 1, calendarDetails)

  /* Reject invalid input! */
  if (day < 1) throwGanttError('illegalNegativeDay', {date})
  const isInvalid: boolean = isNaN(year) || isNaN(day) || (typeof monthName === 'number' && monthName < 1)
  if (isInvalid) throwGanttError('illegalDateOutOfBounds', {date})

  /* Calculate days from previous years */
  const isLeap = isCustomLeapYear(year, calendarConfig, true)

  /* Handle Ordinal Dates (No month block in the format) */
  if (!monthName) {
    const maxDays = isLeap ? (calendarDetails.daysInStandardYear + (calendarDetails.leapYearRule?.extraDays ?? 1)) : calendarDetails.daysInStandardYear
    if (day < 1 || day > maxDays) throwGanttError('illegalDay4Year', {date, day, year})

    const days = daysFromYears + day + calendarConfig.offsetToDayZero
    return new ParsedDateImpl(days, details, `${year}${delimiter}${day}`)
  }

  /* Handle Standard/Intercalary Month Dates */
  const months = calendarDetails.months

  const searchMonth = typeof monthName === 'string' ? monthName.toLowerCase() : ''
  const monthIndex = typeof monthName === 'number' ? monthName - 1 :
    months.findIndex(m => m.name?.toLowerCase() === searchMonth || m.shortname?.toLowerCase() === searchMonth)
  if (monthIndex === -1) throwGanttError('illegalNegativeMonth', {date})
  if (monthIndex >= months.length) throwGanttError('illegalMonth4Year', {date, month: (monthIndex + 1), year})

  details.push({unit: 'month', value: (monthIndex + 1)})

  let allowedDays = months[monthIndex]!.days
  if (isLeap && calendarDetails.leapYearRule?.applyToMonthIndex === monthIndex) {
    allowedDays += (calendarDetails.leapYearRule.extraDays ?? 1)
  }

  const monthNameFinal = months[monthIndex]!.shortname ?? months[monthIndex]!.name ?? String(monthIndex + 1)
  if (day < 1 || day > allowedDays) throwGanttError('illegalDay4Month', {date, day, month: monthNameFinal})

  let daysFromCurrentYearMonths = 0
  for (let i = 0; i < monthIndex; i++) {
    daysFromCurrentYearMonths += months[i]!.days
    if (isLeap && calendarDetails.leapYearRule?.applyToMonthIndex === i) {
      daysFromCurrentYearMonths += (calendarDetails.leapYearRule.extraDays ?? 1)
    }
  }

  const days = daysFromYears + daysFromCurrentYearMonths + day + calendarConfig.offsetToDayZero

  return new ParsedDateImpl(days, details, `${year}${delimiter}${monthNameFinal}${delimiter}${day}`)
}

function calculateDaysForYears(upToYear: number, details: RuleBasedDetails): number {
  const {leapYearRule, daysInStandardYear} = details
  let totalDays = upToYear * daysInStandardYear

  if (leapYearRule) {
    if (leapYearRule.ruleType === 'interval' && leapYearRule.intervalYears) {
      totalDays += Math.floor(upToYear / leapYearRule.intervalYears) * (leapYearRule.extraDays ?? 1)
    } else if (leapYearRule.ruleType === 'gregorian') {
      totalDays += Math.floor(upToYear / 4) - Math.floor(upToYear / 100) + Math.floor(upToYear / 400)
    }
  }

  return totalDays
}

/**
 * Fills up partial date creation options with default values.
 * Makes sure to have a complete set of options.
 *
 * @param partialOptions partial date parsing options, may be empty
 */
function mergeOptions(partialOptions: Partial<DateParseOptions> = {}): DateParseOptions {
  return {
    checkForRepetition: false,
    checkForTimeOfDay: false, ...partialOptions
  }
}
