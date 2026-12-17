import {GanttItem, ParsedDate} from "../types/event-types";
import {StartOrEnd} from "../types/types";
import {CalendarConfig} from "../types/calendar-types";
import {parseRuleBasedDate_v2} from "../../calculations/day-to-rulebased-date-parser_v2";
import {parseDaysToPositionalDateString_v2} from "../../calculations/day-to-positional-date-parser_v2";
import {
  parseDaysToGregorianDateString,
  parseDaysToNonGregorianDateString
} from "../../calculations/day-to-rulebased-date-parser";
import {parseDaysToPositionalDateString} from "../../calculations/day-to-positional-date-parser";
import {DateCreationOptions} from "../types/parameter-option-types"


const defaultOptions: DateCreationOptions = {
  forceInputFormat: false, useFullWeekdayNames: false, isEstimate: false,
  hideDays: false, hideMonths: false, hideWeekdays: false,
}

/**
 * Formats any date to a string.
 */
export const DateFormatter = {

  // --- v1: days to string ---

  /** Creates date for calendar axis. Called a lot! */
  forAxis,
  /** Creates date in input format, estimates may be shortened. Hides weekdays. Called when measuring time differences. */
  forTimeDiffWithDays,
  /** Parses `'today'` date with calendar's `input date format`. Also omits weekdays. */
  forToday,

  // --- v2: date to string ---

  /** Creates date in input format, estimates may be shortened. Hides weekdays. Called upon creation of context menu. */
  forContextMenu,
  /** Creates date in input format, estimates may be shortened. Hides weekdays. Called when measuring time differences. */
  forTimeDiffWithDate,
  /** Contains full names of weekdays. Called when hovering events. */
  forTooltip
}


function forAxis(days: number, calConfig: CalendarConfig, partialOptions: Partial<DateCreationOptions> = {}): string {
  return formatDate_v1(days, calConfig, {...defaultOptions, ...partialOptions})
}

function forTimeDiffWithDays(days: number, calConfig: CalendarConfig): string {
  return formatDate_v1(days, calConfig, {...defaultOptions, hideWeekdays: true})
}

function forToday(days: number, calConfig: CalendarConfig): string {
  return formatDate_v1(days, calConfig, {...defaultOptions, forceInputFormat: true, hideWeekdays: true})
}

function formatDate_v1(days: number,
                       calConfig: CalendarConfig,
                       options: DateCreationOptions): string {

  switch (calConfig.type) {
    case 'rule-based':
      if (calConfig.id === 'gregorian')
        return parseDaysToGregorianDateString(days, calConfig, options)
      else
        return parseDaysToNonGregorianDateString(days, calConfig, options)
    case 'positional':
      return parseDaysToPositionalDateString(days, calConfig, options)
    default:
      return 'n/a'
  }

}

function forContextMenu(ganttEvent: GanttItem, calConfig: CalendarConfig, whichDate: StartOrEnd): string {
  return formatDate_v2(ganttEvent, calConfig, whichDate, defaultOptions)
}

function forTimeDiffWithDate(ganttEvent: GanttItem, calConfig: CalendarConfig, whichDate: StartOrEnd): string {
  return formatDate_v2(ganttEvent, calConfig, whichDate, {...defaultOptions, hideWeekdays: true})
}

function forTooltip(ganttEvent: GanttItem, calConfig: CalendarConfig, whichDate: StartOrEnd): string {
  return formatDate_v2(ganttEvent, calConfig, whichDate, {...defaultOptions, useFullWeekdayNames: true})
}

function formatDate_v2(ganttEvent: GanttItem,
                       calConfig: CalendarConfig,
                       whichDate: StartOrEnd,
                       options: DateCreationOptions): string {

  const date: ParsedDate = whichDate === 'start' ? ganttEvent.parsedStartDate : ganttEvent.parsedEndDate

  switch (calConfig.type) {
    case 'rule-based':
      return parseRuleBasedDate_v2(date, calConfig, options)
    case 'positional':
      return parseDaysToPositionalDateString_v2(date, calConfig, options)
    default:
      return 'n/a'
  }

}
