import {TFile} from 'obsidian'
import {GanttItem, NO_GROUP} from '../data/types/event-types'
import {EventFileReader} from './event-file-reader'
import {getFilteredFiles} from './file-collector'
import {ChartContext} from '../context/chart-context'
import {GroupedQueryResults} from '../context/bases-context'
import {debug} from '../util/debug'

export class ChartDataLoader {
  constructor(private readonly chartCtx: ChartContext) {
  }

  /**
   * Fetches and parses Gantt items from Bases query results or fallback file collections.
   */
  async getGanttItems(): Promise<GanttItem[]> {
    debug.info(`getGanttItems >>`)
    let fileCount = 0
    let events: GanttItem[] = []

    const eventReader = new EventFileReader(this.chartCtx)

    if (this.chartCtx.hasBasesContext) {

      const queryResults: GroupedQueryResults[] = this.chartCtx.filesFilteredByBase

      if (queryResults.length === 1 && queryResults[0]?.groupName === undefined) {
        debug.info(`getGanttItems -- load from base w/o grouping`)

        const queryResult = queryResults[0]!

        const files: TFile[] = queryResult.files
        events = await eventReader.parseFiles(files)
        fileCount = files.length
      } else {
        debug.info(`getGanttItems -- load from base with grouping`)

        for (const group of queryResults) {
          fileCount += group.files.length
          const groupName = group.groupName ?? NO_GROUP
          const tempEvents = await eventReader.parseFiles(group.files)
          for (const event of tempEvents) {
            event.group = groupName
            events.push(event)
          }
        }
      }

    } else {
      debug.info(`getGanttItems -- load code block`)

      const files: TFile[] = getFilteredFiles(this.chartCtx)
      events = await eventReader.parseFiles(files)
      fileCount = files.length
    }

    this.chartCtx.diagnostics.contextFilesCount = fileCount
    this.chartCtx.diagnostics.contextEventCount = events.length

    debug.info(`getGanttItems << fileCount (${fileCount}), events (${events.length})`)
    return events
  }
}
