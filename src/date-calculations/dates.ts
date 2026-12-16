import {CalendarConfig} from '../types/calendar-types'
import {throwGanttError} from '../model/gantt-error'
import {parseDaysToPositionalDateString} from './day-to-positional-date-parser'
import {parseDaysToGregorianDateString, parseDaysToNonGregorianDateString} from './day-to-rulebased-date-parser'

export const TODAY = 'today'
const TODAY_SUFFIX_PATTERN = /^[+-][1-9]\d*$/

/**
 * Calculate 'today' as absolute integer value (days since DayZero)
 * @param date trimmed input, starts with 'TODAY'
 * @param config
 */
export function parseDescriptiveDateToValidInput(date: string, config: CalendarConfig): string {
  if (!config.today) throwGanttError('missingTodayDate', {date, id: config.id})

  let absoluteDay = config.today

  if (date.trim().length > TODAY.length) {
    const suffix = date.slice(TODAY.length).trim()
    if (TODAY_SUFFIX_PATTERN.test(suffix)) absoluteDay += Number(suffix)
    else throwGanttError('invalidFormatTodayDate', {date})
  }

  /* pass calculated day count into description generator */
  return createAxisDateDescription(absoluteDay, config, {asInput: true})
}

export type DateCreationOptions = {
  asInput: boolean
  forTooltip: boolean
  isEstimate: boolean
  hideDays: boolean
  hideMonths: boolean
  hideWeekdays: boolean
}

/* called during runtime, to get axis description */
export function createAxisDateDescription(days: number,
                                          calendarConfig: CalendarConfig,
                                          partialOptions: Partial<DateCreationOptions> = {}): string {

  const resolvedOptions: DateCreationOptions = {
    asInput: false,
    forTooltip: false,
    isEstimate: false,
    hideDays: false,
    hideMonths: false,
    hideWeekdays: false,
    ...partialOptions
  }

  switch (calendarConfig.type) {
    case 'rule-based':
      if (calendarConfig.id === 'gregorian')
        return parseDaysToGregorianDateString(days, calendarConfig, resolvedOptions)
      else
        return parseDaysToNonGregorianDateString(days, calendarConfig, resolvedOptions)
    case 'positional':
      return parseDaysToPositionalDateString(days, calendarConfig, resolvedOptions.forTooltip)
    default:
      return 'n/a'
  }

}
