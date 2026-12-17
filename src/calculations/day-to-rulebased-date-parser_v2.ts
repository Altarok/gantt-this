import {DateFormatComponent, RuleBasedCalendarConfig, RuleBasedDetails} from '../data/types/calendar-types'
import {shortenLargeNumber} from '../util/math-util'
import {DateCreationOptions} from './dates'
import {DatePart, ParsedDate} from '../data/types/event-types'

/**
 * Extracts a numeric unit value from `ganttEvent.details` by unit name.
 */
function getUnitValue(dateParts: DatePart[], unitName: string): number | undefined {
  return dateParts.find(entry => entry.unit === unitName)?.value
}

export function parseRuleBasedDate_v2(date: ParsedDate,
                                      config: RuleBasedCalendarConfig,
                                      options: DateCreationOptions): string {

  const dateParts = date.details

  const details = config.ruleBasedDetails
  const year = getUnitValue(dateParts, 'year') ?? 1
  const month = getUnitValue(date.details, 'month')
  const day = getUnitValue(date.details, 'day')

  const monthFinal = !options.hideMonths ? resolveMonthLabel(month, details) : undefined
  const dayFinal = !options.hideMonths && !options.hideDays ? day : undefined

  return mergeOutputFormatDateElements(date.days, options, config, year, monthFinal, dayFinal)
}

/**
 * Formats year, month, and day components according to `calConfig.ruleBasedDetails`.
 */
function mergeOutputFormatDateElements(absDays: number,
                                       options: DateCreationOptions,
                                       calConfig: RuleBasedCalendarConfig,
                                       year: number,
                                       month?: string,
                                       day?: number): string {
  const format: DateFormatComponent[] = getDateFormat(options.forceInputFormat, calConfig.ruleBasedDetails)
  const displayedYear = shiftYearIfNeeded(year, calConfig.ruleBasedDetails.noYearZero)
  const weekdayPrefix = resolveWeekdayLabel(absDays, options, calConfig)

  const outputParts: string[] = format.map(component => {
    if (component === 'year') return shortenLargeNumber(/* displayedYear. */year, true, 0)
    if (component === 'month' && (options.forceInputFormat || !options.hideMonths)) return month ?? ''
    if (component === 'day' && (options.forceInputFormat || !options.hideDays)) {
      return day !== undefined ? day.toString().padStart(2, '0') : ''
    }
    return ''
  })


  const epochSuffix = getEpochSuffix(year, calConfig)
  return (
    weekdayPrefix
    + (!epochSuffix ? displayedYear.sign : '')
    + outputParts.filter(Boolean).join(calConfig.delimiter)
    + epochSuffix
  )
}

function getDateFormat(useInput: boolean, ruleBasedDetails: RuleBasedDetails): DateFormatComponent[] {
  return useInput ? ruleBasedDetails.format : ruleBasedDetails.outputFormat
}

function shiftYearIfNeeded(yearValue: number, noYearZero: boolean | undefined): { year: number, sign: '-' | '' } {
  const y = (noYearZero === true && yearValue <= 0) ? yearValue - 1 : yearValue
  return {year: Math.abs(y), sign: y < 0 ? '-' : ''}
}

function getEpochSuffix(year: number, config: RuleBasedCalendarConfig): string {
  const suffixRaw = year < 1 ? config.bcSuffix : config.adSuffix
  return suffixRaw ? ` ${suffixRaw}` : ''
}

/**
 * Resolves month label from calendar config or falls back to a zero-padded month number.
 */
function resolveMonthLabel(monthIndex: number | undefined, details: RuleBasedDetails): string | undefined {
  if (monthIndex === undefined) return undefined
  const monthDef = details.months?.[monthIndex - 1]
  return monthDef?.shortname ?? monthDef?.name ?? monthIndex.toString().padStart(2, '0')
}

/**
 * Resolves the formatted weekday label for an event's day value.
 */
function resolveWeekdayLabel(absDays: number,
                             options: DateCreationOptions,
                             calConfig: RuleBasedCalendarConfig): string {
  if (options.hideWeekdays || options.forceInputFormat || options.hideDays || !calConfig.weekdays) {
    return ''
  }
  const totalDays = absDays - calConfig.offsetToDayZero - calConfig.weekdays.offset - 1
  const dayCount = calConfig.weekdays.dayCount
  const dayIndex = ((totalDays % dayCount) + dayCount) % dayCount
  const weekday = calConfig.weekdays.days[dayIndex]
  const weekdayStr = options.useFullWeekdayNames ? weekday?.name : (weekday?.short ?? weekday?.name)
  return weekdayStr ? `${weekdayStr}, ` : ''
}
