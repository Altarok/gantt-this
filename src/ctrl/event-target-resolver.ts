import {GanttItem} from '../data/types/event-types'

/**
 * Checks whether the target of an event (MouseEvent/TouchEvent) is a Gantt event.
 * If so, returns file path.
 *
 * @param chartEvents
 * @param eventTarget
 * @param options
 */
export function resolveEventTarget(chartEvents: GanttItem[],
                                   eventTarget?: HTMLElement,
                                   options: { allowEra?: boolean } = {allowEra: false}): GanttItem | undefined {
  let dataID = resolveDataId(eventTarget)
  if (!dataID) return
  if (dataID.includes('-rep-')) dataID = dataID.replace(/-rep-.*/, '')
  const ganttItem = chartEvents.find((d: GanttItem) => d.id === dataID)
  if (ganttItem?.displayType === 'era' && !options.allowEra) return
  return ganttItem
}

function resolveDataId(eventTarget?: HTMLElement): string | undefined {
  return eventTarget?.getAttribute?.('data-id') ?? undefined
}
