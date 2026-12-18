import {DateCreationOptions} from '../data/types/parameter-option-types'
import {DateFormatComponent, RuleBasedCalendarConfig} from '../data/types/calendar-types'

export const ParseUtilsRuleBased = {
  getDateFormat,
  getEpochSuffix,
  resolveWeekdayLabel
}

/**
 * Returns a leading-space-prefixed epoch suffix for a date.
 * Real world example:
 * - `'BCE'` or `'BC'` for dates before year 1
 * - `'CE'` or `'AD'` for dates after year 1 (including)
 *
 * @param val - Numeric year or absolute day index
 * @param calConfig - Rule-based calendar configuration holding BC/AD suffix strings
 * @returns Formatted suffix such as `' BCE'` or `' CE'`, or `''` when unset
 */
function getEpochSuffix(val: number, calConfig: RuleBasedCalendarConfig): string {
  if (!Number.isFinite(val)) return ''
  const suffixRaw = val < 1 ? calConfig.bcSuffix : calConfig.adSuffix
  return suffixRaw ? ` ${suffixRaw}` : ''
}


/**
 * Selects the active date format component list for a rule-based calendar.
 * This is any combination of `'year'`, `'month'` and `'date'` in any order.
 *
 * @param options - Date creation options controlling input/output format selection
 * @param calConfig - Rule-based calendar configuration
 * @returns Ordered list of date format components
 */
function getDateFormat(options: DateCreationOptions, calConfig: RuleBasedCalendarConfig): DateFormatComponent[] {
  return options.forceInputFormat ? calConfig.ruleBasedDetails.format : calConfig.ruleBasedDetails.outputFormat
}

/**
 * Builds the formatted weekday label prefix (e.g. `'Mon, '`) for an absolute day.
 *
 * @param absoluteDay - Absolute index of day on infinite timeline
 * @param options - Date creation options controlling visibility and name length
 * @param calConfig - Rule-based calendar configuration
 * @returns Weekday prefix with trailing comma and space, or `''` when suppressed
 */
function resolveWeekdayLabel(absoluteDay: number,
                             options: DateCreationOptions,
                             calConfig: RuleBasedCalendarConfig): string {
  if (options.hideWeekdays || options.forceInputFormat || options.hideDays || !calConfig.weekdays)
    return ''

  const dayIndex = getWeekdayIndex(absoluteDay, calConfig)
  if (dayIndex < 0)
    return ''

  const weekday = calConfig.weekdays.days[dayIndex]
  const weekdayStr = options.useFullWeekdayNames ? weekday?.name : (weekday?.short ?? weekday?.name)
  return weekdayStr ? `${weekdayStr}, ` : ''
}

/**
 * Computes the modulo index into a calendar's weekday table for an absolute day.
 *
 * @param absoluteDay - Day index on the infinite timeline
 * @param calConfig - Rule-based calendar configuration with weekday definitions
 * @returns Wrapped index in `[0, dayCount - 1]`, or `-1` if weekdays are invalid
 */
function getWeekdayIndex(absoluteDay: number, calConfig: RuleBasedCalendarConfig): number {
  const weekdays = calConfig.weekdays
  if (!weekdays || weekdays.dayCount <= 0 || !Number.isFinite(absoluteDay)) {
    return -1
  }
  const totalDays = absoluteDay - calConfig.offsetToDayZero - weekdays.offset - 1
  const dayCount = weekdays.dayCount
  return ((totalDays % dayCount) + dayCount) % dayCount
}
