import {ChartContext} from '../../context/chart-context'
import {GanttRenderEngine} from '../../render/svg-drawer'
import {GanttItem, RepeatRule} from '../../data/types/event-types'
import {Css} from '../../data/constants'
import {TooltipRendererHelper} from './tooltip-renderer-helper'
import {CalendarConfig} from '../../data/types/calendar-types'
import {DateFormatter} from '../../data/parser/date-to-string-parser'
import {formatIntegerWithCommas} from '../../util/math-util'
import {TimeParser} from "../../data/parser/event-time-parser"
import {StartOrEnd} from "../../data/types/types"

export class TooltipContentBuilder extends TooltipRendererHelper {
  constructor(chartCtx: ChartContext,
              engine: GanttRenderEngine) {
    super(chartCtx, engine)
  }

  destroy(): void {
    /* do nothing */
  }

  /**
   * Create tooltip content. Used as callback by {@link SelfAligningHoverPopover}.
   * @param tooltip the popover's main div: hoverEl
   * @param event currently hovered by your mouse
   */
  render(tooltip: HTMLElement, event: GanttItem): void {

    const innerContent = tooltip.createDiv({cls: Css.tooltip.tooltip})

    /* Keep method order! */
    this.addTitle(innerContent, event)
    this.addSelectedBasePropertiesTable(innerContent, event)
    this.addClickToOpenHint(innerContent, event)
    this.addDetailedDate(innerContent, event)
  }

  /** Adds title to tooltip. This is either the event's name or its filename. */
  private addTitle(innerContent: HTMLDivElement, event: GanttItem) {
    const tooltipTitle = (event.name || event.file.basename)
    innerContent.createDiv({text: tooltipTitle, cls: Css.tooltip.title})
  }

  /** Creates table and fills it with properties selected in the surrounding base. */
  private addSelectedBasePropertiesTable(innerContent: HTMLDivElement, event: GanttItem) {
    if (!this.hasSelectedBaseProperties) return /* fast-fail */

    const selectedProperties: { key: string, value: string }[] | undefined
      = this.chartCtx.bases?.readPropertyValues(event)
    if (!selectedProperties || selectedProperties.length === 0) return

    innerContent.createDiv({text: 'Selected Base properties:', cls: Css.tooltip.dateDetails})
    const table = innerContent.createEl('table', {cls: Css.tooltip.table})

    for (const property of selectedProperties) {
      const row = table.insertRow()
      const cellKey = row.insertCell()
      cellKey.textContent = property.key
      const cellVal = row.insertCell()
      cellVal.textContent = property.value
    }

  }

  /** Adds hint 'Click to open in new tab' to tooltip. */
  private addClickToOpenHint(innerContent: HTMLDivElement, event: GanttItem) {
    if (event.displayType === 'era')
      innerContent.createDiv({text: 'Right-click era events to open related file', cls: Css.tooltip.link})
    else
      innerContent.createDiv({text: 'Click to open in new tab', cls: Css.tooltip.link})
  }

  /**
   * Add event date details to bottom of tooltip.
   * Dates get parsed to output format in all their glory. Every optional parameter gets pumped into this one.
   * @param innerContent where to add the tooltip
   * @param item
   */
  private addDetailedDate(innerContent: HTMLDivElement, item: GanttItem) {

    const calendarConfig = this.chartCtx.calendarCache.get(item.calendarId)
    if (!calendarConfig) return
    const datesContainer = innerContent.createDiv({cls: Css.tooltip.dateDetails})

    /* Add current date */
    this.addEventDateBelowTableRow(datesContainer, item, calendarConfig)

    /* If event repeats, add repeating event metadata */
    if (item.repeatRule) this.addRepetitionMetadata(datesContainer, item.repeatRule)

    /* If user wants to see the internal absolute day, add it to the very bottom. */
    if (this.addDaySuffixToTooltipTitle) this.addAbsoluteDayCount(datesContainer, item)
  }


  private addEventDateBelowTableRow(container: HTMLDivElement,
                                    item: GanttItem,
                                    calConfig: CalendarConfig) {
    const cls = Css.tooltip.suffixRow /* CSS class */

    if (item.isTimeSpan) {

      const dateRow1 = container.createDiv({cls: Css.tooltip.repeatRow})
      dateRow1.createSpan({cls, text: `From: ${dateInExtensiveFormat(item, calConfig, 'start')}`})

      const dateRow2 = container.createDiv({cls: Css.tooltip.repeatRow})
      dateRow2.createSpan({cls, text: `To: ${dateInExtensiveFormat(item, calConfig, 'end')}`})

    } else {

      const dateRow = container.createDiv({cls: Css.tooltip.repeatRow})
      dateRow.createSpan({cls, text: `Date: ${dateInExtensiveFormat(item, calConfig, 'start')}`})

    }
  }

  private addRepetitionMetadata(container: HTMLDivElement, repeatRule: RepeatRule) {
    const {delta, step} = repeatRule
    /*
     * [0] TODO if delta is very big and step = `day` -> round down to years
     */
    const text = delta > 1 ? `Repeats every ${formatIntegerWithCommas(delta)} ${step}s` : `Repeats every ${step}`
    container.createDiv({text, cls: Css.tooltip.suffixRow})
  }

  /** Adds absolute start and end day to tooltip. Use to compare events. */
  private addAbsoluteDayCount(container: HTMLDivElement, item: GanttItem) {
    const {startDay, endDay} = item
    const text = item.isTimeSpan
      ? `Absolute days: ${formatIntegerWithCommas(startDay)} to ${formatIntegerWithCommas(endDay)}`
      : `Absolute day: ${formatIntegerWithCommas(startDay)}`
    container.createDiv({text, cls: Css.tooltip.suffixRow})
  }

  private get addDaySuffixToTooltipTitle(): boolean {
    return this.settings.uxAddDaySuffixToTooltipTitle
  }

  private get hasSelectedBaseProperties(): boolean {
    return this.chartCtx.bases?.hasSelectedProperties() ?? false
  }
}

function dateInExtensiveFormat(ganttEvent: GanttItem, cc: CalendarConfig, whichDate: StartOrEnd): string {
  const date = DateFormatter.forTooltip(ganttEvent, cc, whichDate)
  const timeOfDay = ganttEvent.getTimeOfDay(whichDate)
  const time = timeOfDay ? TimeParser.toHumanReadableTime(timeOfDay, cc, true) : null
  return date + (time ? ` at ${time}` : '')
}
