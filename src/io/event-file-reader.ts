import {GroupOrCalendarSettings} from '../data/types/settings-types'
import {EventId, GanttItem, GanttItemDisplayType, ParsedDate, TimeOfDay} from '../data/types/event-types'
import {CalendarConfig} from '../data/types/calendar-types'
import {FrontMatterCache, TFile} from 'obsidian'
import {findPredecessorsAndSuccessors} from './event-hierarchy-reader'
import {getCalendarDefinition} from './calendar-file-reader'
import {GanttError} from '../data/model/gantt-error'
import {ChartContext} from '../context/chart-context'
import {GanttItemImpl} from '../data/model/gantt-item'
import {DateParser} from '../data/parser/string-to-date-parser'
import {NO_TIME_OF_DAY} from '../data/model/event-time'
import {TimeParser} from '../data/parser/event-time-parser'

export class EventFileReader {
  /**
   * This is the unique ID of each event. Necessary to quickly find events.
   */
  private incrementalId = 0

  constructor(private readonly chartCtx: ChartContext) {
    /* Mainly used to reset the ID*/
  }

  private get propertyReader() {
    return this.chartCtx.propertyReader
  }

  /**
   * Parse given files to {@link GanttItem}s.
   * Call from outside Obsidian's Bases.
   */
  async parseFiles(files: TFile[]): Promise<GanttItem[]> {
    const items: GanttItem[] = []

    const mappedCalendarConfigs: Record<string, GroupOrCalendarSettings>
      = Object.fromEntries(this.chartCtx.settings.calendars.map((c) => [c.id, c]))

    for (const file of files) try {
      const cache = this.chartCtx.metadataCache.getFileCache(file)
      const frontMatter = cache?.frontmatter

      if (!frontMatter) continue

      let {startDate, endDate} = this.propertyReader.getEventTimestamps(frontMatter, file)

      if (startDate === undefined || startDate === null || startDate === '') {
        if (this.chartCtx.settings.useFilenameAsFallbackStartDate) startDate = file.basename
        else continue
      }

      const calendarId: string = this.propertyReader.getEventCalendarName(frontMatter, file)

      if (!calendarId || (mappedCalendarConfigs[calendarId] && !mappedCalendarConfigs[calendarId].visible)) continue

      const calendarConfig = await getCalendarDefinition(calendarId, this.chartCtx)

      const ganttItem: GanttItem | null = this.createItem(startDate, endDate, calendarId,
        calendarConfig, file, frontMatter, `${++this.incrementalId}`)
      if (!ganttItem) continue
      items.push(ganttItem)
    } catch (err) {
      if (err instanceof GanttError) this.chartCtx.addErr(err)
    }

    findPredecessorsAndSuccessors(this.chartCtx.plugin.app, items, this.propertyReader)

    return items
  }


  createItem(startDateInput: string,
             endDateInput: string | undefined,
             /** Calendar to use for event */
             calendarId: string,
             calendarConfig: CalendarConfig | undefined,
             file: TFile,
             frontMatter: FrontMatterCache,
             id: EventId): GanttItem | null {

    let startDate: ParsedDate | undefined
    let endDate: ParsedDate | undefined

    try {
      const dateParseOptions = {checkForRepetition: true, checkForTimeOfDay: true}

      startDate = DateParser.fromRawFrontmatter(startDateInput, calendarConfig, dateParseOptions)
      if (!startDate) return null
      if (endDateInput) endDate = DateParser.fromRawFrontmatter(endDateInput, calendarConfig, dateParseOptions)
    } catch (err) {
      if (err instanceof GanttError) this.chartCtx.addErr(err, file)
      return null
    }

    let fallbackTimeOfDay: TimeOfDay | undefined
    try {
      const rawFrontmatterTimeOfDay = this.propertyReader.getEventTimeOfDay(frontMatter, file)
      fallbackTimeOfDay = rawFrontmatterTimeOfDay ? TimeParser.fromRawInput(rawFrontmatterTimeOfDay, calendarConfig) : NO_TIME_OF_DAY
    } catch (err) {
      if (err instanceof GanttError) this.chartCtx.addErr(err, file)
      fallbackTimeOfDay = NO_TIME_OF_DAY
    }


    startDate.timeOfDay ??= fallbackTimeOfDay

    let isTimeSpan = false

    if (endDateInput && endDate) {
      endDate.timeOfDay ??= fallbackTimeOfDay

      if (endDate.days + (endDate.timeOfDay?.fractionOfDay ?? 0) > startDate.days + (startDate.timeOfDay?.fractionOfDay ?? 0)) {
        isTimeSpan = true
      } else {
        this.chartCtx.addLog('endDateNotAfterStartDate', {end: endDate.display, start: startDate.display}, file)
        endDate = startDate
      }
    }

    endDate ??= startDate
    endDate.timeOfDay ??= fallbackTimeOfDay

    const displayType: GanttItemDisplayType = this.propertyReader.getEventSymbol(frontMatter, file, isTimeSpan)

    const group = this.propertyReader.getEventGroup(frontMatter, file)
    const color = this.propertyReader.getEventColor(frontMatter, file, group, calendarId)

    const item = new GanttItemImpl(id, isTimeSpan,
      this.propertyReader.getEventName(frontMatter, file),
      startDate, endDate,
      group,
      displayType,
      this.propertyReader.getSvgIconID(frontMatter, file),
      this.propertyReader.getSvgIconColor(frontMatter, file),
      calendarId,
      color,
      file.path,
      this.propertyReader.getHeaderToLinkTo(frontMatter, file),
      frontMatter,
      file)

    if (endDateInput && endDate.repeatRule) item.repeatRule = endDate.repeatRule
    else if (startDate.repeatRule) item.repeatRule = startDate.repeatRule

    delete endDate.repeatRule
    delete startDate.repeatRule

    return item
  }

}
