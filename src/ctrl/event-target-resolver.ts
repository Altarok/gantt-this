import {debug} from '../util/debug'
import {GanttItem} from '../types/event-types'

/**
 * Checks whether the target of an event (MouseEvent/TouchEvent) is a Gantt event.
 * If so, returns file path.
 *
 * @param chartEvents
 * @param eventTarget
 */
export function resolveEventTarget(chartEvents: GanttItem[],
                                   eventTarget?: HTMLElement): GanttItem | undefined {
  let dataID = eventTarget?.getAttribute?.('data-id')
  debug.log(`openEventFileInNewTab >> data-id ${dataID}`)
  if (!dataID) return
  if (dataID.contains('-rep-')) dataID = dataID.replace(/-rep-.*/, '')
  return chartEvents.find((d: GanttItem) => d.id === dataID)
}
