import {FrontMatterCache, TFile} from 'obsidian'
import {
  EventId,
  GanttItem,
  GanttItemDisplayType,
  NO_GROUP,
  ParsedDate,
  RepeatRule,
  TimeOfDayParsed
} from '../types/event-types'
import {debug} from '../util/debug'
import {CalendarConfig} from '../types/calendar-types'
import {DateFormatter} from "../date-calculations/dates";

export class GanttItemImpl implements GanttItem {
  predecessors: EventId[] = []
  successors: EventId[] = []

  /* stuff for repetition: */
  isRecurringInstance = false
  repeatRule: RepeatRule | undefined
  parentEventId: string | undefined = undefined

  lane: number | undefined = undefined
  /**
   * If a user groups events not by their default `gantt-group` property, this field will overwrite the default group.
   */
  private overwriteGroup: string | undefined = undefined

  constructor(readonly id: string,
              readonly isTimeSpan: boolean,
              readonly name: string,
              readonly startDate: ParsedDate,
              readonly endDate: ParsedDate,
              private readonly groupValue: string,
              readonly displayType: GanttItemDisplayType,
              private readonly displayIcon: string | undefined,
              private readonly displayIconColor: string,
              readonly calendarId: string,
              readonly color: string | undefined,
              readonly link: string,
              readonly headerToLinkTo: string | undefined,
              readonly frontMatter: FrontMatterCache,
              readonly file: TFile) {
    debug.log(`Created event ** from ${link}`)
  }

  get filepath(): string {
    return this.link
  }

  get filepathWithHeader(): string {
    return this.headerToLinkTo ? `${this.link}#${this.headerToLinkTo}` : this.link
  }

  get startDateDisplay(): string {
    return this.startDate.display.trim()
  }

  get isNotInAGroup(): boolean {
    return this.group === NO_GROUP
  }

  get fmGroup(): string {
    return this.groupValue
  }

  get group(): string {
    return this.overwriteGroup ?? this.groupValue
  }

  /**
   * Called when grouping with Bases.
   * @param val overwrite value for group
   */
  set group(val: string) {
    this.overwriteGroup = val
  }

  get startDay(): number {
    return this.startDate.days
  }

  get endDay(): number {
    return this.endDate.days
  }

  get isStartDayEstimate(): boolean {
    return this.startDate.isEstimate
  }

  get isEndDayEstimate(): boolean {
    return this.endDate.isEstimate
  }

  get duration(): number {
    return this.isTimeSpan ? (this.endDay - this.startDay) : 0
  }

  get startDayWithTimeOfDay(): number {
    return this.startDay + (this.startDate.timeOfDay?.value ?? 0)
  }

  get endDayWithTimeOfDay(): number {
    return this.endDay + (this.endDate.timeOfDay?.value ?? 0)
  }

  get startTimeOfDay(): TimeOfDayParsed | undefined {
    return this.startDate.timeOfDay
  }

  get endTimeOfDay(): TimeOfDayParsed | undefined {
    return this.endDate.timeOfDay
  }

  get svgIconID(): string | undefined {
    return this.displayIcon
  }

  get svgIconColor(): string {
    return this.displayIconColor
  }

  cloneRepeatEvent(startDay: number, duration: number): GanttItem {
    const endDay = this.isTimeSpan ? startDay + duration : startDay

    const newStartDate: ParsedDate = {...this.startDate, days: startDay}
    const newEndDate: ParsedDate = {...this.endDate, days: endDay}

    const clone = new GanttItemImpl(`${this.id}-rep-${startDay}`,
      this.isTimeSpan,
      this.name,
      newStartDate,
      newEndDate,
      this.groupValue,
      this.displayType,
      this.displayIcon,
      this.displayIconColor,
      this.calendarId,
      this.color,
      this.link,
      this.headerToLinkTo,
      this.frontMatter,
      this.file
    )

    clone.predecessors = this.predecessors
    clone.successors = this.successors
    clone.repeatRule = this.repeatRule

    clone.isRecurringInstance = true
    clone.parentEventId = this.id
    clone.lane = this.lane

    return clone
  }

  /*
   * TODO extend!
   */
  compare(other: GanttItem): boolean {
    return this.startDay === other.startDay
      && this.endDay === other.endDay
      && this.name === other.name
      && this.displayType === other.displayType
      && JSON.stringify(this.predecessors) === JSON.stringify(other.predecessors)
      && JSON.stringify(this.successors) === JSON.stringify(other.successors)
  }

  get parsedStartDate(): ParsedDate {
    return this.startDate
  }

  get parsedEndDate(): ParsedDate {
    return this.endDate
  }

  formatDateForContextMenu(calendarConfig: CalendarConfig, whichDate: 'start' | 'end'): string {
    return DateFormatter.forContextMenu(this, calendarConfig, whichDate)
  }

}
