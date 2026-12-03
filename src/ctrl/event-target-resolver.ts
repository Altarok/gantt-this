import {debug} from '../util/debug'
import {GanttItem} from '../types/event-types'

/**
 * Checks whether the target of an event (MouseEvent/TouchEvent) is a Gantt event.
 * If so, returns file path.
 *
 * TODO add function resolve data-id
 *
 * @param chartEvents
 * @param eventTarget
 * @param options
 */
export function resolveEventTarget(chartEvents: GanttItem[],
                                   eventTarget?: HTMLElement,
                                   options: { allowEra?: boolean } = {allowEra: false}): GanttItem | undefined {
  let dataID = eventTarget?.getAttribute?.('data-id')
  debug.log(`openEventFileInNewTab >> data-id ${dataID}`)
  if (!dataID) return
  if (dataID.includes('-rep-')) dataID = dataID.replace(/-rep-.*/, '')
  const ganttItem = chartEvents.find((d: GanttItem) => d.id === dataID)
  if (ganttItem?.displayType === 'era' && !options.allowEra) return
  return ganttItem
}


