import {
  CalendarConfig,
  DateFormatComponent,
  PositionalCalendarConfig,
  PositionalDetails,
  RuleBasedCalendarConfig
} from '../data/types/calendar-types'
import {runOffsetCalculations} from '../calculations/calendar-offset-calc'
import {throwGanttError} from '../data/model/gantt-error'
import {ChartContext} from '../context/chart-context'
import {Consts} from '../data/constants'
import {DateParser} from "../data/parser/string-to-date-parser"
import {DEFAULT_FALLBACK_CALENDAR} from "../data/consts/default-plugin-settings"


export function parseAndCleanCalendar(newCalendarConfig: CalendarConfig,
                                      filePath: string,
                                      calendarID: string,
                                      chartCtx: ChartContext): void {

  newCalendarConfig.link = filePath

  /* Calculate offset once! */
  newCalendarConfig.offsetToDayZero = runOffsetCalculations(newCalendarConfig.sharedOffset)
  newCalendarConfig.startDay = newCalendarConfig.startDay ? runOffsetCalculations(newCalendarConfig.startDay) : undefined
  newCalendarConfig.endDay = newCalendarConfig.endDay ? runOffsetCalculations(newCalendarConfig.endDay) : undefined

  cleanupWeekdays(newCalendarConfig)


  const {type} = newCalendarConfig

  if (type === 'positional') {
    safetyCheckPositionalConfig(newCalendarConfig)
    extendPositionalConfigDetails(newCalendarConfig)
  } else if (type === 'rule-based') {
    safetyCheckRuleBasedConfig(newCalendarConfig)
  } else {
    throwGanttError('unknownCalendarType', {type})
  }

  addTodayDateAsAbsoluteDay(newCalendarConfig)

  /* Cache calendar */
  chartCtx.calendarCache.set(calendarID, newCalendarConfig)
}

function cleanupWeekdays(config: CalendarConfig) {
  let isValid = true
  const {weekdays: w} = config

  if (w) {
    if (Number.isNaN(w.offset)) isValid = false
    else if (!w.days || w.days.length < 2) isValid = false
    else w.days.forEach(d => {
        if (!d?.name || !d?.short) isValid = false
      })
  } else isValid = false

  if (!w || !isValid) delete config.weekdays // = undefined
  else w.dayCount = w.days.length
}


function safetyCheckPositionalConfig(config: PositionalCalendarConfig): void {
  if (!config.positionalUnits?.length)
    throwGanttError('positionalCalendarMissingSegments', {id: config.id})
  if (!config.delimiter)
    throwGanttError('positionalCalendarConfigWithoutDelimiter', {id: config.id})
}

/**
 * Normalizes optional positional detail flags from parsed YAML so non-boolean values become false.
 *
 * @param config - Positional calendar configuration object to mutate in place
 */
function extendPositionalConfigDetails(config: PositionalCalendarConfig): void {
  const rawDetailsInput: Partial<Record<keyof PositionalDetails, unknown>> =
    typeof config.positionalDetails === 'object' && config.positionalDetails !== null
      ? config.positionalDetails
      : {}

  /* If it was not missing, create each parameter missed by the user */
  config.positionalDetails = {
    oneBased: rawDetailsInput.oneBased === true,
    hideLeadingUnits: rawDetailsInput.hideLeadingUnits === true,
    colorAxisDates: rawDetailsInput.colorAxisDates === true
  }
}

/**
 * This is a dangerous workaround!
 */
const DEFAULT_CAL_DATE_FORMAT: DateFormatComponent[] = ['year', 'month', 'day'] as const

/**
 * Validates and populates default values for rule-based calendar configurations.
 */
function safetyCheckRuleBasedConfig(config: RuleBasedCalendarConfig) {
  const {ruleBasedDetails} = config
  config.offsetToDayZero = Number.isNaN(config.offsetToDayZero) ? 0 : config.offsetToDayZero
  ruleBasedDetails.format ??= DEFAULT_CAL_DATE_FORMAT
  ruleBasedDetails.outputFormat ??= ruleBasedDetails.format
  ruleBasedDetails.months ??= []

  if (ruleBasedDetails.leapYearRule && ruleBasedDetails.leapYearRule.ruleType !== 'none') {
    ruleBasedDetails.leapYearRule.extraDays =
      Number.isNaN(ruleBasedDetails.leapYearRule.extraDays) ? 1 : ruleBasedDetails.leapYearRule.extraDays
  }

  if (ruleBasedDetails.months.length > 0) {
    let expectedDaysInYear = 0
    ruleBasedDetails.months.forEach(month => expectedDaysInYear += month.days)
    if (expectedDaysInYear !== ruleBasedDetails.daysInStandardYear) throwGanttError('calendarDaysInStandardMismatch',
      {calendarID: config.id, daysInStandardYear: ruleBasedDetails.daysInStandardYear})
  }
}

function addTodayDateAsAbsoluteDay(newCalendarConfig: CalendarConfig) {
  const {today} = newCalendarConfig

  if (today) {
    /* Check user input for correct type! */
    if (typeof today === 'string') {
      const parsedInput = DateParser.fromCleanDate(String(today), newCalendarConfig)
      newCalendarConfig.today = parsedInput?.days ?? undefined
    } else if (typeof today !== 'number') {
      /* Number would be fine, everything else must be deleted since it would break some code */
      delete newCalendarConfig.today
    }

  } else if (DEFAULT_FALLBACK_CALENDAR === newCalendarConfig.id.toLowerCase()) {
    /* Add the current date to gregorian calendar */
    newCalendarConfig.today = getGregorianTodayInAbsoluteDays()
  }
}

function getGregorianTodayInAbsoluteDays(): number {
  return Consts.DAYS_FROM_0_12_31_TO_1_1_1970 + Math.floor(Date.now() / (24 * 60 * 60 * 1000))
}
