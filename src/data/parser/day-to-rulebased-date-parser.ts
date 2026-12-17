import {DateFormatComponent, RuleBasedCalendarConfig, RuleBasedDetails} from "../types/calendar-types";
import {DateCreationOptions} from "../types/parameter-option-types";
import {isCustomLeapYear, isGregorianLeapYear} from "../../calculations/leap-year-calc";
import {shortenLargeNumber} from "../../util/math-util";

/**
 * Calculates days from 0001-01-01 (Day 1) to Jan 1st of `year`.
 * Handles both positive and negative years correctly.
 */
function getDaysToYearStart(year: number): number {
  const y = year - 1
  return y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400)
}

export function parseDaysToGregorianDateString(days: number,
                                               config: RuleBasedCalendarConfig,
                                               options: DateCreationOptions): string {
  const details = config.ruleBasedDetails
  let remainingDays = days - config.offsetToDayZero

  let year = Math.floor((remainingDays - 1) / 365.2425 + 1)

  /* Calculate days from Day 1 (0001-01-01) to the start of `year` */
  let totalDaysToYearStart = getDaysToYearStart(year)

  /* Adjust year downward if our estimate overshot */
  while (totalDaysToYearStart >= remainingDays) {
    year--
    totalDaysToYearStart = getDaysToYearStart(year)
  }

  /* Adjust year upward if our estimate undershot */
  while (getDaysToYearStart(year + 1) < remainingDays) {
    year++
    totalDaysToYearStart = getDaysToYearStart(year)
  }

  /* Calculate 1-based day of the year (e.g., Jan 1st is Day 1) */
  remainingDays -= totalDaysToYearStart

  const monthDays = [31, isGregorianLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

  let month = 1
  for (const daysInMonth of monthDays) {
    if (remainingDays > daysInMonth) {
      remainingDays -= daysInMonth
      month++
    } else break
  }

  const monthCount = details.months?.length ?? 12

  if (month > monthCount) {
    month -= monthCount
    year += 1
  }

  let monthFinal: string | undefined
  let dayFinal: number | undefined

  if (!options.hideMonths) {
    const monthDef = details.months?.[month - 1]
    monthFinal = monthDef?.shortname ?? monthDef?.name ?? month.toString().padStart(2, '0')
    if (!options.hideDays) dayFinal = remainingDays
  }

  return mergeOutputFormatDateElements(days, options, config, year, monthFinal, dayFinal)
}

export function parseDaysToNonGregorianDateString(days: number,
                                                  config: RuleBasedCalendarConfig,
                                                  options: DateCreationOptions): string {

  const details = config.ruleBasedDetails
  let remainingDays = days - config.offsetToDayZero

  let year = 1

  /* Fast-forward or rewind large day counts using interval cycles */
  if (details.leapYearRule?.ruleType === 'interval' && details.leapYearRule.intervalYears) {
    const interval = details.leapYearRule.intervalYears
    const extra = details.leapYearRule.extraDays ?? 1

    /* Calculate average days in one full interval cycle (e.g., 4 years) */
    const daysInCycle = details.daysInStandardYear * interval + extra

    if (Math.abs(remainingDays) > daysInCycle) {
      const cycles = Math.floor(remainingDays / daysInCycle)
      year += cycles * interval
      remainingDays -= cycles * daysInCycle
    }
  }

  /* Determine the Year (bidirectional adjustment) */
  if (remainingDays > 0) {
    while (true) {
      /* Calculate the length of the current year being evaluated */
      const isLeap = isCustomLeapYear(year, config, true)
      const daysInYear = details.daysInStandardYear + (isLeap ? (details.leapYearRule?.extraDays ?? 1) : 0)

      if (remainingDays > daysInYear) {
        remainingDays -= daysInYear
        year++
      } else {
        break
      }
    }
  } else {
    /* For negative days or 0, decrement year until remainingDays fits into positive day-of-year range */
    while (remainingDays <= 0) {
      year--
      const isLeap = isCustomLeapYear(year, config, true)
      const daysInYear = details.daysInStandardYear + (isLeap ? (details.leapYearRule?.extraDays ?? 1) : 0)
      remainingDays += daysInYear
    }
  }

  /* Determine the Month and Day */
  let monthFinal: string | undefined
  let dayFinal: number | undefined

  if (!options.hideMonths) {
    const isLeap = isCustomLeapYear(year, config, true)

    if (details.months && details.months.length > 0) {
      for (let m = 0; m < details.months.length; m++) {
        const monthDef = details.months[m]
        if (!monthDef) break
        let monthDays = monthDef.days

        /* Apply leap year day adjustments to the matching month/holiday index */
        if (isLeap && details.leapYearRule?.applyToMonthIndex === m) {
          monthDays += details.leapYearRule.extraDays ?? 1
        }

        if (remainingDays > monthDays) {
          remainingDays -= monthDays
        } else {
          monthFinal = monthDef.shortname ?? monthDef.name ?? String(m + 1).padStart(2, '0')
          if (!options.hideDays) dayFinal = remainingDays
          break
        }
      }
    } else {
      if (!options.hideDays) dayFinal = remainingDays
    }
  }

  return mergeOutputFormatDateElements(days, options, config, year, monthFinal, dayFinal)
}

/** Construct date based on calConfig.ruleBasedDetails.format */
function mergeOutputFormatDateElements(absDays: number,
                                       options: DateCreationOptions,
                                       calConfig: RuleBasedCalendarConfig,
                                       year: number, month?: string, day?: number) {

  const format: DateFormatComponent[] = getDateFormat(options.forceInputFormat, calConfig.ruleBasedDetails)

  const displayedYear: { year: number, sign: '-' | '' } = shiftYearIfNeeded(year, calConfig.ruleBasedDetails.noYearZero)

  let weekdayStr: string | undefined = undefined
  if (!options.hideWeekdays) if (!options.forceInputFormat && !options.hideDays && calConfig.weekdays) {
    const totalDays = absDays - calConfig.offsetToDayZero - calConfig.weekdays?.offset - 1 /* -1 for human to array shift */
    const dayCount = calConfig.weekdays.dayCount
    const dayIndex = ((totalDays % dayCount) + dayCount) % dayCount
    const weekday = calConfig.weekdays?.days[dayIndex]
    weekdayStr = options.useFullWeekdayNames ? weekday?.name : (weekday?.short ?? weekday?.name)
  }

  const outputParts: string[] = format.map(component => {
    if (component === 'year') return shortenLargeNumber(displayedYear.year, true, 0)
    if (component === 'month' && (options.forceInputFormat || !options.hideMonths)) return month ?? ''
    if (component === 'day' && (options.forceInputFormat || !options.hideDays)) return day?.toString().padStart(2, '0') ?? ''
    return ''
  })

  const epochSuffix = getEpochSuffix(absDays, calConfig)
  const dayPrefix = weekdayStr ? `${weekdayStr}, ` : ''
  return dayPrefix
    + (!epochSuffix ? displayedYear.sign : '')
    + outputParts.filter(Boolean).join(calConfig.delimiter)
    + epochSuffix
}

function getDateFormat(useInput: boolean, ruleBasedDetails: RuleBasedDetails): DateFormatComponent[] {
  return useInput ? ruleBasedDetails.format : ruleBasedDetails.outputFormat
}

function shiftYearIfNeeded(yearValue: number, noYearZero: boolean | undefined): { year: number, sign: '-' | '' } {
  const y = (noYearZero === true && yearValue <= 0) ? yearValue - 1 : yearValue
  return {year: Math.abs(y), sign: y < 0 ? '-' : ''}
}

function getEpochSuffix(days: number, config: RuleBasedCalendarConfig) {
  const suffixRaw = days < 1 ? config.bcSuffix : config.adSuffix
  return suffixRaw ? ` ${suffixRaw}` : ''
}

