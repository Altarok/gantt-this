import {DatePart, ParsedDate} from "../types/event-types";
import {DateFormatComponent, RuleBasedCalendarConfig, RuleBasedDetails} from "../types/calendar-types";
import {DateCreationOptions} from "../types/parameter-option-types"
import {shortenLargeNumber} from "../../util/math-util"
import {ParseUtilsRuleBased} from "../../util/parser-util"

/**
 * Extracts a numeric unit value from `ganttEvent.details` by unit name.
 */
function getUnitValue(dateParts: DatePart[], unitName: string): number | undefined {
  return dateParts.find(entry => entry.unit === unitName)?.value
}

export function parseRuleBasedDate_v2(date: ParsedDate,
                                      calConfig: RuleBasedCalendarConfig,
                                      options: DateCreationOptions): string {

  const dateParts = date.details

  const details = calConfig.ruleBasedDetails
  const year = getUnitValue(dateParts, 'year') ?? 1
  const month = getUnitValue(date.details, 'month')
  const day = getUnitValue(date.details, 'day')

  const monthFinal = !options.hideMonths ? resolveMonthLabel(month, details) : undefined
  const dayFinal = !options.hideMonths && !options.hideDays ? day : undefined

  const weekdayPrefix = dayFinal ? ParseUtilsRuleBased.resolveWeekdayLabel(date.days, options, calConfig) : ''

  return mergeOutputFormatDateElements(options, calConfig, weekdayPrefix, year, monthFinal, dayFinal)
}

/**
 * Formats year, month, and day components according to `calConfig.ruleBasedDetails`.
 */
function mergeOutputFormatDateElements(options: DateCreationOptions,
                                       calConfig: RuleBasedCalendarConfig,
                                       weekdayPrefix: string,
                                       year: number,
                                       month?: string,
                                       day?: number): string {
  const format: DateFormatComponent[] = ParseUtilsRuleBased.getDateFormat(options, calConfig)
  const displayedYear = shiftYearIfNeeded(year, calConfig.ruleBasedDetails.noYearZero)

  const outputParts: string[] = format.map(component => {
    if (component === 'year') return shortenLargeNumber(displayedYear.year, true, 0)
    if (component === 'month' && (options.forceInputFormat || !options.hideMonths)) return month ?? ''
    if (component === 'day' && (options.forceInputFormat || !options.hideDays)) {
      return day !== undefined ? day.toString().padStart(2, '0') : ''
    }
    return ''
  })

  const epochSuffix = ParseUtilsRuleBased.getEpochSuffix(year, calConfig)

  return weekdayPrefix
    + (!epochSuffix ? displayedYear.sign : '')
    + outputParts.filter(Boolean).join(calConfig.delimiter)
    + epochSuffix
}


function shiftYearIfNeeded(yearValue: number, noYearZero: boolean | undefined): { year: number, sign: '-' | '' } {
  // const y = (noYearZero === true && yearValue <= 0) ? yearValue - 1 : yearValue
  const isNegative = noYearZero ? yearValue < 1 : yearValue < 0
  return {year: Math.abs(yearValue), sign: isNegative ? '-' : ''}
}


/**
 * Resolves month label from calendar config or falls back to a zero-padded month number.
 */
function resolveMonthLabel(monthIndex: number | undefined, details: RuleBasedDetails): string | undefined {
  if (monthIndex === undefined) return undefined
  const monthDef = details.months?.[monthIndex - 1]
  return monthDef?.shortname ?? monthDef?.name ?? monthIndex.toString().padStart(2, '0')
}

