import {CalendarConfig} from '../../types/calendar-types'
import {ParsedDate, RepeatRule, TimeOfDayParsed} from '../../types/event-types'
import {throwGanttError} from '../../model/gantt-error'
import {createRepeatRule} from '../../util/recurring-events'
import {splitOnce} from '../../const/constants'
import {createParsedDate, parseTimeOfDay} from '../../date-calculations/event-date-input-calc'
import {DateFormatter} from '../../date-calculations/dates'

const TODAY = 'today'
const TODAY_SUFFIX_PATTERN = /^[+-][1-9]\d*$/

export type DateParseOptions = {
  checkForRepetition: boolean
  checkForTimeOfDay: boolean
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

/**
 * Splits given raw date input at `' '` and tries to parse the part after as time of day.
 * @param date
 * @param config
 */
function extractAndParseTimeOfDay(date: string, config: CalendarConfig): { date: string, time?: TimeOfDayParsed } {
  if (!date.includes(' ')) return {date} /* fast-fail */

  const parts = splitOnce(date, ' ')
  if (parts.left && parts.right && /\d+(:\d+)*/.test(parts.right)) {
    const timeOfDayParsed = parseTimeOfDay(parts.right, config)
    /* Actually found time of day ? */
    if (timeOfDayParsed) return {date: parts.left, time: timeOfDayParsed} /* OK */
  }
  return {date} /* slow-fail */
}

/**
 * Parses raw string input from event files to date metadata.
 * Done once per loaded event, ___not during runtime___.
 *
 * @throws GanttError on fail - 3/3 checked!
 * @return a new {@link ParsedDate}
 */
export function parseRawEventFrontmatterDate(rawFrontmatterDate: string,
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
  }

  /*
   * 3.: Parse time of day
   */
  let timeOfDayParsed: TimeOfDayParsed | undefined
  if (options.checkForTimeOfDay) {
    const dateAndTimeOfDay = extractAndParseTimeOfDay(rawDate, config)
    rawDate = dateAndTimeOfDay.date
    timeOfDayParsed = dateAndTimeOfDay.time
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

  const parsedDate = createParsedDate(cleanInput, config)

  if (parsedDate) {
    parsedDate.repeatRule = repeatRule
    parsedDate.isEstimate = isEstimate
    parsedDate.timeOfDay = timeOfDayParsed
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
