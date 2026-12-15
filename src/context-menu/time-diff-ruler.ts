import {ChartContext} from '../model/chart-context'
import {GanttItem} from '../types/event-types'
import {GanttRenderEngine} from '../render/svg-drawer'
import {GanttChartView} from '../view/gantt-chart-view'
import {debug} from '../util/debug'
import {resolveEventTarget} from '../ctrl/event-target-resolver'
import {createAxisDateDescription} from '../date-calculations/dates'
import {CalendarConfig} from '../types/calendar-types'
import {formatIntegerWithCommas, shortenLargeNumber} from '../util/mathe'
import {Point} from '../types/render-types'

type Pointer = 'start' | 'end' | undefined

/**
 * Ephemeral ruler overlay that measures time distance from a clicked event
 * anchor to the pointer and cleans up all listeners and DOM nodes on destroy.
 */
export class TimeDistanceRuler {
  private readonly eventSvgLayer: SVGSVGElement
  private readonly eventSvgEl: SVGElement | undefined
  private readonly overlayGroup: SVGGElement
  private readonly rulerLine: SVGLineElement
  private readonly anchorDot: SVGCircleElement
  private readonly targetDot: SVGCircleElement
  private readoutEl: HTMLDivElement | null = null

  private readonly anchorDays: number
  private readonly anchorX: number
  private readonly anchorY: number
  private readonly anchorPointer: Pointer
  private targetX = 0
  private targetY = 0
  private destroyed = false
  private targetPointer: Pointer

  private readonly handleMouseMoveBound: (e: MouseEvent) => void
  private readonly handleClickBound: (e: MouseEvent) => void
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void
  private readonly handleContextMenuBound: (e: MouseEvent) => void
  private readonly anchorHtml: HTMLElement

  constructor(readonly renderEngine: GanttRenderEngine,
              readonly chartCtx: ChartContext,
              readonly ganttEvent: GanttItem,
              readonly mouseEvent: MouseEvent) {
    this.anchorHtml = mouseEvent.target as HTMLElement
    this.eventSvgLayer = this.view.eventSvg

    this.eventSvgEl = this.view.findSvgElementById<SVGElement>(ganttEvent.id)
      ?? this.anchorHtml?.closest<SVGElement>('[data-id]')
      ?? undefined

    const svgPoint = this.clientToSvgPoint(mouseEvent.clientX, mouseEvent.clientY)
    const anchorDayData = this.resolveAnchorDays(this.ganttEvent, svgPoint.x)
    this.anchorDays = anchorDayData.absoluteDay
    this.anchorPointer = anchorDayData.pointer
    this.anchorX = this.renderEngine.getXPosition(this.anchorDays)
    this.anchorY = this.resolveAnchorY(svgPoint.y, this.eventSvgEl)

    this.overlayGroup = this.view.eventLayer.createSvg('g',
      {cls: 'gt-time-ruler-layer', attr: {'pointer-events': 'none'}})

    this.rulerLine = this.overlayGroup.createSvg('line', {cls: 'gt-time-ruler-line'})
    this.rulerLine.setAttribute('x1', String(this.anchorX))
    this.rulerLine.setAttribute('y1', String(this.anchorY))
    this.rulerLine.setAttribute('x2', String(this.anchorX))
    this.rulerLine.setAttribute('y2', String(this.anchorY))

    this.anchorDot = this.overlayGroup.createSvg('circle', {cls: 'gt-time-ruler-anchor'})
    this.anchorDot.setAttribute('cx', String(this.anchorX))
    this.anchorDot.setAttribute('cy', String(this.anchorY))

    this.targetDot = this.overlayGroup.createSvg('circle', {cls: 'gt-time-ruler-anchor'})
    this.targetDot.setAttribute('cx', String(this.anchorX))
    this.targetDot.setAttribute('cy', String(this.anchorY))
    this.targetDot.setAttribute('visibility', 'hidden')

    this.handleMouseMoveBound = this.handleMouseMove.bind(this)
    this.handleClickBound = this.handleClick.bind(this)
    this.handleKeyDownBound = this.handleKeyDown.bind(this)
    this.handleContextMenuBound = this.handleContextMenu.bind(this)

    this.chartCtx.stateMachine.startMeasuring()
    // this.eventHighlightRenderer.render(this.targetHtml, this.ganttEvent, this.svgEl)
    this.attachListeners()
  }

  /**
   * Removes SVG elements, clears event highlight, resets StateMachine measuring
   * state, and detaches global/SVG event listeners.
   */
  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true

    this.detachListeners()
    this.overlayGroup.remove()
    this.readoutEl?.remove()
    this.readoutEl = null
    this.chartCtx.stateMachine.stopMeasuring()
  }

  private resolveAnchorDays(ganttEvent: GanttItem,
                            clickSvgX: number): { absoluteDay: number, pointer: Pointer } {
    if (ganttEvent.isTimeSpan) {
      const startX = this.renderEngine.getXPosition(ganttEvent.startDay)
      const endX = this.renderEngine.getXPosition(ganttEvent.endDay)
      const distToStart = Math.abs(clickSvgX - startX)
      const distToEnd = Math.abs(clickSvgX - endX)
      if (distToEnd < distToStart) {
        return {absoluteDay: ganttEvent.endDay, pointer: 'end'}
      } else {
        return {absoluteDay: ganttEvent.startDay, pointer: 'start'}
      }
    }
    return {absoluteDay: ganttEvent.startDay, pointer: undefined}
  }

  private resolveAnchorY(fallbackSvgY: number, eventSvg?: SVGElement): number {
    if (!this.eventSvgLayer) return fallbackSvgY
    const bbox = eventSvg?.getBoundingClientRect()
    if (!bbox || !bbox.width && !bbox.height) return fallbackSvgY
    const svgRect = this.view.eventSvg.getBoundingClientRect()
    return (bbox.top - svgRect.top) + bbox.height / 2
  }

  private clientToSvgPoint(clientX: number, clientY: number): Point {
    const rect = this.eventSvgLayer.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    }
  }


  private handleClick(e: MouseEvent): void {
    e.preventDefault()
    e.stopPropagation()
    this.destroy()
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.destroy()
    }
  }

  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault()
    this.destroy()
  }

  private attachListeners(): void {
    window.addEventListener('mousemove', this.handleMouseMoveBound)
    window.addEventListener('click', this.handleClickBound, {capture: true})
    window.addEventListener('keydown', this.handleKeyDownBound)
    window.addEventListener('contextmenu', this.handleContextMenuBound, {capture: true})
  }

  private detachListeners(): void {
    window.removeEventListener('mousemove', this.handleMouseMoveBound)
    window.removeEventListener('click', this.handleClickBound, {capture: true})
    window.removeEventListener('keydown', this.handleKeyDownBound)
    window.removeEventListener('contextmenu', this.handleContextMenuBound, {capture: true})
  }

  private get view(): GanttChartView {
    return this.renderEngine.view
  }


  private handleMouseMove(mouseEvent: MouseEvent): void {

    const targetHtml = mouseEvent.target as HTMLElement
    const targetEvent: GanttItem | undefined = resolveEventTarget(this.renderEngine.rawData, targetHtml, {allowEra: false})

    const svgPoint: Point = this.clientToSvgPoint(mouseEvent.clientX, mouseEvent.clientY)
    let targetDays: number

    if (targetEvent) {

      const targetEventSvgEl = this.view.findSvgElementById<SVGElement>(targetEvent.id)
        ?? targetHtml?.closest<SVGElement>('[data-id]')
        ?? undefined

      const targetDayData = this.resolveAnchorDays(targetEvent, svgPoint.x);
      targetDays = targetDayData.absoluteDay
      this.targetPointer = targetDayData.pointer
      this.targetX = this.renderEngine.getXPosition(targetDays)
      this.targetY = this.resolveAnchorY(svgPoint.y, targetEventSvgEl)

      this.targetDot.setAttribute('cx', String(this.targetX))
      this.targetDot.setAttribute('cy', String(this.targetY))
      this.targetDot.setAttribute('visibility', 'visible')

    } else {
      targetDays = this.renderEngine.getDayFromPosition(svgPoint.x)

      this.targetX = svgPoint.x
      this.targetY = svgPoint.y

      this.targetDot.setAttribute('visibility', 'hidden')
    }

    debug.info(`showTimeDiff >> target day ${targetDays}`)
    this.rulerLine.setAttribute('x2', String(this.targetX))
    this.rulerLine.setAttribute('y2', String(this.targetY))

    this.showTimeDiff(targetDays, svgPoint, targetEvent)

  }

  showTimeDiff(targetDays: number, svgPoint: Point, targetEvent?: GanttItem) {
    this.readoutEl?.remove()

    this.readoutEl = this.createDistanceReadout(targetDays, targetEvent)
    const chartRect = this.view.chartContainer.getBoundingClientRect()

    const clipEl = this.view.chartContainer.closest('.view-content') ?? this.view.chartContainer.parentElement
    const clipRect = clipEl ? clipEl.getBoundingClientRect() : chartRect
    const visibleBottom = Math.min(chartRect.bottom, clipRect.bottom)

    const left = Math.min(Math.max(0, svgPoint.x + 8), chartRect.right - chartRect.left - this.readoutEl.clientWidth)
    this.readoutEl.style.left = `${left}px`

    const top = Math.min(Math.max(0, svgPoint.y + 8), visibleBottom - chartRect.top - this.readoutEl.clientHeight)
    this.readoutEl.style.top = `${top}px`
  }

  private createDistanceReadout(targetDays: number, targetEvent?: GanttItem): HTMLDivElement {
    debug.log(`createDistanceReadout >> ${this.anchorDays} -> ${targetDays}`)

    const anchorCalConfig = this.chartCtx.calendarCache.get(this.ganttEvent.calendarId)

    const el: HTMLDivElement = this.view.chartContainer.createDiv('gt-distance-readout')
    this.renderDelta(el, targetDays, anchorCalConfig)
    this.renderSeparator(el)

    if (anchorCalConfig) {
      this.renderAnchorDate(el, anchorCalConfig)
      this.renderTargetDate(el, anchorCalConfig, targetDays, targetEvent)
    }

    debug.log(`createDistanceReadout <<`)
    return el
  }

  private renderDelta(readout: HTMLDivElement, targetDays: number, anchorCalConfig?: CalendarConfig): void {

    const deltaLine = readout.createDiv({cls: 'gt-distance-readout-title'})

    const absoluteDiffDays = Math.abs(targetDays - this.anchorDays)
    const direction = targetDays > this.anchorDays ? '+' : '-'
    if (absoluteDiffDays === 0) {
      deltaLine.textContent = `+-0 days`
      return
    } else if (absoluteDiffDays === 1) {
      deltaLine.textContent = `${direction}1 day`
      return
    }

    const absoluteDiff = `${formatIntegerWithCommas(absoluteDiffDays)} days`
    const estimateDiff = anchorCalConfig ? formatLargestUnitEstimate(absoluteDiffDays, anchorCalConfig) : undefined
    const optionalEstimateDiff = (estimateDiff && estimateDiff !== absoluteDiff) ? ` (~${estimateDiff})` : ''

    deltaLine.textContent = `${direction}${absoluteDiff}${optionalEstimateDiff}`
  }

  private renderSeparator(readout: HTMLDivElement) {
    readout.createDiv({cls: 'gt-distance-readout-divider'})
  }

  private renderAnchorDate(readout: HTMLDivElement, anchorCalConfig: CalendarConfig) {
    const anchorDateLabel = createAxisDateDescription(this.anchorDays, anchorCalConfig,
      {hideWeekdays: true})
    const fromLine = readout.createDiv({cls: 'gt-distance-readout-value'})
    fromLine.textContent = `From: ${anchorDateLabel}, (${dateNamePrefix(this.anchorPointer)}'${this.ganttEvent.name}')`
  }

  private renderTargetDate(readout: HTMLDivElement, anchorCalConfig: CalendarConfig, targetDays: number,
                           targetEvent?: GanttItem) {
    const targetCalConfig = targetEvent ? this.chartCtx.calendarCache.get(targetEvent?.calendarId) : undefined
    const targetDateLabel = createAxisDateDescription(targetDays, targetCalConfig ?? anchorCalConfig,
      {hideWeekdays: true})
    const toLine = readout.createDiv({cls: 'gt-distance-readout-value'})
    const suffix = targetEvent ? `, (${dateNamePrefix(this.targetPointer)}'${targetEvent.name}')` : ''
    toLine.textContent = `To: ${targetDateLabel}${suffix}`
  }

}

function dateNamePrefix(pointer: Pointer) {
  if (pointer === 'start') return 'start of '
  if (pointer === 'end') return 'end of '
  return ''
}

function formatLargestUnitEstimate(absoluteDays: number,
                                   calConfig: CalendarConfig): string {
  const localDays = absoluteDays - calConfig.offsetToDayZero
  const sign = localDays < 0 ? '-' : ''
  let remaining = Math.abs(localDays)

  if (calConfig.type === 'positional') {
    const sortedUnits = [...calConfig.positionalUnits]
    .filter((u) => u.days > 0)
    .sort((a, b) => b.days - a.days)

    if (sortedUnits.length === 0) {
      return `${sign}${remaining} days`
    }

    const parts: string[] = []
    for (const unit of sortedUnits) {
      const count = Math.floor(remaining / unit.days)
      if (count > 0) {
        parts.push(`${count} ${unit.name}`)
        remaining -= count * unit.days
      }
    }

    if (remaining > 0 || parts.length === 0) {
      parts.push(`${remaining} days`)
    }

    return `${sign}${parts.slice(0, 2).join(', ')}`
  }

  const {daysInStandardYear, leapYearRule, months} = calConfig.ruleBasedDetails
  const daysPerYear =
    leapYearRule?.ruleType === 'gregorian' ? 365.2425 : daysInStandardYear

  if (!daysPerYear || daysPerYear <= 0) {
    return `${sign}${remaining} days`
  }

  const years = Math.floor(remaining / daysPerYear)
  remaining -= years * daysPerYear

  if (years >= 3) {
    return `${sign}${shortenLargeNumber(years + (remaining / daysPerYear))} years`
  }

  const avgMonthDays =
    months.length > 0
      ? months.reduce((sum, m) => sum + m.days, 0) / months.length
      : daysPerYear / months.length

  const monthsCount = avgMonthDays > 0 ? Math.floor(remaining / avgMonthDays) : 0
  remaining = Math.round(remaining - monthsCount * avgMonthDays)

  const parts: string[] = []
  if (years > 0) parts.push(`${years} year`)
  if (monthsCount > 0) parts.push(`${monthsCount} months`)
  if (remaining > 0 || parts.length === 0) parts.push(`${remaining} days`)

  return `${sign}${parts.join(', ')}`
}
