import {DatePart, ParsedDate} from "../types/event-types"
import {RuleBasedCalendarConfig} from "../types/calendar-types"
import {DateCreationOptions} from "../types/parameter-option-types"
import {ParseUtilsRuleBased} from "../../util/parser-util"
import {Sign} from "../types/types";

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
  const month = getUnitValue(date.details, 'month') // TODO backup to 1?
  const day = getUnitValue(date.details, 'day')

  const monthFinal: string | undefined = ParseUtilsRuleBased.resolveMonthLabel(options, details, month)
  const dayFinal = !options.hideMonths && !options.hideDays ? day : undefined

  return mergeOutputFormatDateElements(date.days, options, calConfig, year, monthFinal, dayFinal)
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
  const displayedYear: { year: number, sign: Sign } = shiftYearIfNeeded(year, calConfig.ruleBasedDetails.noYearZero)
  const epochSuffix = ParseUtilsRuleBased.getEpochSuffix(year, calConfig)

  return ParseUtilsRuleBased.createDate(options, calConfig, absDays, epochSuffix, displayedYear, month, day)
}

function shiftYearIfNeeded(yearValue: number, noYearZero?: boolean): { year: number, sign: Sign } {
  const isNegative = noYearZero ? yearValue < 1 : yearValue < 0
  return {year: Math.abs(yearValue), sign: isNegative ? '-' : ''}
}



