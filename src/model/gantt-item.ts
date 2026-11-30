import {FrontMatterCache, TFile} from 'obsidian'
import {EventId, GanttItem, GanttItemDisplayType, NO_GROUP, RepeatRule, TimeOfDayParsed} from '../types/event-types'

export class GanttItemImpl implements GanttItem {
  predecessors: EventId[] = []
  successors: EventId[] = []

  repeatRule: RepeatRule | undefined
  isRecurringInstance = false
  parentEventId: string | undefined = undefined
  lane: number | undefined = undefined
  private readonly isEndDateAfterStartDate: boolean

  constructor(readonly id: string,
              readonly name: string,
              // readonly startDate: ParsedDate,
              // readonly endDate: ParsedDate,
              readonly startDateDisplayRaw: string,
              readonly endDateDisplayRaw: string, /* TODO unused */
              readonly startDays: number,
              readonly endDays: number,
              readonly startTimeOfDay: TimeOfDayParsed,
              readonly endTimeOfDay: TimeOfDayParsed,
              private groupValue: string,
              readonly displayType: GanttItemDisplayType,
              readonly displayIcon: string | undefined,
              readonly displayIconColor: string,
              readonly calendarId: string,
              readonly color: string | undefined,
              readonly link: string | undefined,
              readonly frontMatter: FrontMatterCache,
              readonly file: TFile) {
    this.isEndDateAfterStartDate = this.endDay >= this.startDay
      && this.endDayWithTimeOfDay > this.startDayWithTimeOfDay
  }

  get startDateDisplay(): string {
    return this.startDateDisplayRaw.trim()
  }

  get isNotInAGroup(): boolean {
    return this.groupValue === NO_GROUP
  }

  get group(): string {
    return this.groupValue
  }

  set group(val: string) {
    this.groupValue = val
  }

  get isTimeSpan(): boolean {
    return this.isEndDateAfterStartDate
  }

  get startDay(): number {
    return this.startDays
  }

  get endDay(): number {
    return this.endDays
  }

  get startDayWithTimeOfDay(): number {
    return this.startDays + this.startTimeOfDay.value
  }

  get endDayWithTimeOfDay(): number {
    return this.endDays + this.endTimeOfDay.value
  }

  clone(startDays: number, duration: number): GanttItem {
    const endDays = this.endDays ? startDays + duration : startDays
    const clone = new GanttItemImpl(`${this.id}-rep-${startDays}`,
      this.name,
      this.startDateDisplayRaw,
      this.endDateDisplayRaw,
      startDays,
      endDays,
      this.startTimeOfDay,
      this.endTimeOfDay,
      this.groupValue,
      this.displayType,
      this.displayIcon,
      this.displayIconColor,
      this.calendarId, /* todo mv calendarID */
      this.color,
      this.link,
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
   * TODO maybe extend?
   */
  compare(other: GanttItem): boolean {
    return this.startDays === other.startDays
      && this.endDays === other.endDays
      && this.name === other.name
      && this.displayType === other.displayType
      && JSON.stringify(this.predecessors) === JSON.stringify(other.predecessors)
      && JSON.stringify(this.successors) === JSON.stringify(other.successors)
  }

}
