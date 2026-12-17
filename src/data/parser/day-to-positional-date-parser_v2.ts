import {DatePart, ParsedDate} from "../types/event-types";
import {DateCreationOptions} from "../types/parameter-option-types";
import {ColoredDateData, PositionalCalendarConfig} from "../types/calendar-types";

/**
 * Extracts a numeric unit value from `dateParts` by unit name.
 */
function getUnitValue(dateParts: DatePart[], unitName: string): number | undefined {
  return dateParts.find(entry => entry.unit === unitName)?.value
}

/**
 * Creates a human-readable formatted date string for positional calendar configs.
 * @param date - Parsed date containing precomputed details and timeline day value
 * @param config - Positional calendar configuration
 * @param options - DateCreationOptions
 * @returns Formatted date string, or empty string if no units are defined
 */
export function parseDaysToPositionalDateString_v2(date: ParsedDate,
                                                   config: PositionalCalendarConfig,
                                                   options: DateCreationOptions): string {
  const parsed = parsePositionalDateSegments(date, config)
  if (!parsed) return ''

  const formattedSegments = parsed.segments.map(segment => segment.digit.toString())

  let dayPrefix = ''
  if (options.useFullWeekdayNames && config.weekdays) {
    const totalDays = date.days - config.offsetToDayZero - config.weekdays?.offset - 1 /* -1 for human to array shift */
    const dayCount = config.weekdays.dayCount
    const dayIndex = ((totalDays % dayCount) + dayCount) % dayCount
    const weekday = config.weekdays?.days[dayIndex]
    if (weekday) dayPrefix = `${weekday.name}, `
  }

  return dayPrefix + parsed.sign + formattedSegments.join(config.delimiter)
}

export function parsePositionalDateWithColor_v2(date: ParsedDate,
                                                config: PositionalCalendarConfig): ColoredDateData | null {
  return parsePositionalDateSegments(date, config)
}

function parsePositionalDateSegments(date: ParsedDate,
                                     config: PositionalCalendarConfig): ColoredDateData | null {

  const unitsCount = config.positionalUnits.length
  if (unitsCount === 0) return null
  // let localDays = days - config.offsetToDayZero
  //
  // let sign = ''
  // if (localDays < 1) {
  //   sign = '-'
  //   localDays = Math.abs(localDays - 1)
  // }
  const sign = date.days - config.offsetToDayZero < 1 ? '-' : ''

  let hideLeadingUnit = config.positionalDetails?.hideLeadingUnits ?? false
  const isOneBased: boolean = config.positionalDetails?.oneBased ?? false /* as opposed to zero-based */
  const segments: { digit: number, color?: string }[] = []

  const unhideThreshold = isOneBased ? 1 : 0

  config.positionalUnits.forEach((unit, index) => {

    const isNotLastUnit = index < unitsCount - 1

    // let unitValue = (isOneBased && isNotLastUnit)
    //   ? Math.floor((localDays - 1) / unit.days)
    //   : Math.floor(localDays / unit.days)
    //
    // localDays -= unitValue * unit.days
    //
    // if (isOneBased && isNotLastUnit) unitValue++
    const rawValue = getUnitValue(date.details, unit.name) ?? 0

    // const digit = Math.trunc(Math.abs(unitValue))
    const digit = Math.trunc(Math.abs(rawValue))
    if (!isNotLastUnit || !hideLeadingUnit) {
      segments.push({digit, color: unit.color})
    } else if (digit > unhideThreshold) {
      hideLeadingUnit = false
      segments.push({digit, color: unit.color})
    }
  })

  return {sign, segments}
}
