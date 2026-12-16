import {FrontMatterCache, TFile} from 'obsidian'
import {CalendarConfig} from './calendar-types'

export const NO_GROUP = ''
export const DEFAULT_TIMESPAN = 'bar'
export const DEFAULT_TIMESTAMP = 'point'

/** Timespans go from a start date to an end date */
const GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESPANS = [DEFAULT_TIMESPAN, 'era'] as const
export type GanttItemDisplayTypeTimespans = (typeof GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESPANS)[number]

/** Timespans only have a start date */
export const GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESTAMP = [DEFAULT_TIMESTAMP,
  'triangle',
  'box',
  'diamond',
  'pentagon',
  'hexagon',
  'octagon',
  'star',
  'vertical-line'] as const
export type GanttItemDisplayTypeTimestamp = (typeof GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESTAMP)[number]

export type GanttItemDisplayType = GanttItemDisplayTypeTimespans | GanttItemDisplayTypeTimestamp

const TIMESPAN_SHAPE_SET = new Set<string>(GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESPANS)
const TIMESTAMP_SHAPE_SET = new Set<string>(GANTT_ITEM_DISPLAY_TYPE_FOR_TIMESTAMP)

export function isTimespan(value: string): value is GanttItemDisplayTypeTimespans {
  return TIMESPAN_SHAPE_SET.has(value)
}

export function isTimestamp(value: string): value is GanttItemDisplayTypeTimestamp {
  return TIMESTAMP_SHAPE_SET.has(value)
}

export type Step = 'day' /* always works */
  | 'year' /* works only for year-based calendars */

export type RepeatRule = {
  delta: number
  step: Step
  /** Start of repetitions. Absolute day on timeline, or negative infinity. */
  startDay: number
  /** End of repetitions. Absolute day on timeline, or positive infinity. */
  endDay: number
}

export type Fraction = { nominator: number, denominator: number }

export type TimeOfDay = {
  /** Raw, unchanged time input */
  input: string
  /** A value between 0 (included) and 1 (excluded) */
  value: number /* 0 < x < 1 */
  /** Time of day fractions, from biggest to smallest. */
  timeOfDayFractions: Fraction[]
}

export type DatePart = { unit: string, value: number }

export type ParsedDate = {
  /** Absolute offset to day 0 of the event's relative calendar. */
  days: number
  /** Date part elements and their respective value. Works for rule-based and positional dates. E.g. {year:1234,month:1(feb),day:15} */
  details: DatePart[]
  /** Human-readable display of date. May include (short) month names if given. */
  display: string

  isEstimate: boolean
  repeatRule?: RepeatRule
  timeOfDay?: TimeOfDay
}


export type EventId = string

/** Chart event */
export type GanttItem = {
  id: EventId
  name: string
  /** True if event has different start and end time values. */
  isTimeSpan: boolean
  /** Raw start date as given by event file. */
  get startDateDisplay(): string
  /** Absolute value ignoring time of day. */
  get startDay(): number
  /** Absolute value ignoring time of day. */
  get endDay(): number
  /** Absolute value ignoring time of day. */
  get duration(): number
  /** Absolute value including time of day. */
  get startDayWithTimeOfDay(): number
  /** Absolute value including time of day. */
  get endDayWithTimeOfDay(): number

  get isStartDayEstimate(): boolean
  get isEndDayEstimate(): boolean

  /** Time of day of event start. */
  get startTimeOfDay(): TimeOfDay | undefined
  /** Time of day of event end. */
  get endTimeOfDay(): TimeOfDay | undefined
  get isNotInAGroup(): boolean
  /** Returns the `gantt-group` property value. 'fm' = frontmatter */
  get fmGroup(): string
  /** Returns the `gantt-group` property value or overwrite value when grouping by Bases. */
  get group(): string
  set group(val: string)

  displayType: GanttItemDisplayType
  color?: string

  get svgIconID(): string | undefined
  get svgIconColor(): string
  calendarId: string
  /**  Entire filepath of event, including directory and file extension. */
  get filepath(): string
  /** Entire filepath of event, including directory and file extension. MAY end on name of header in file (e.g. `dir/dir/name.md#summary`).   */
  get filepathWithHeader(): string

  lane?: number
  frontMatter: FrontMatterCache
  file: TFile
  predecessors: EventId[] // IDs of predecessor GanttItems
  successors: EventId[] // IDs of successors GanttItems

  /* stuff for repetition: */
  repeatRule?: RepeatRule
  isRecurringInstance: boolean
  parentEventId?: EventId

  cloneRepeatEvent(startDays: number, duration: number): GanttItem
  compare(other: GanttItem): boolean

  get parsedStartDate(): ParsedDate
  get parsedEndDate(): ParsedDate

  formatDateForContextMenu(calendarConfig: CalendarConfig, whichDate: 'start' | 'end'): string
}
