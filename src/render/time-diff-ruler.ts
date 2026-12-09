import {ChartContext} from '../model/chart-context'
import {GanttItem} from '../types/event-types'

export type TimeDistanceRulerOptions = {
  context: ChartContext
  svgEl: SVGSVGElement
  event: GanttItem
  clientX: number
  getDayFromPosition: (x: number) => number
  getXPosition: (days: number) => number
  setEventHighlighted: (highlighted: boolean) => void
  // onMeasureComplete?: (anchorDays: number, targetDays: number) => void
}


/**
 * Ephemeral ruler overlay that measures time distance from a clicked event
 * anchor to the pointer and cleans up all listeners and DOM nodes on destroy.
 */
export class TimeDistanceRuler {
  private readonly context: ChartContext
  private readonly svgEl: SVGSVGElement
  private readonly event: GanttItem
  private readonly getDayFromPosition: (x: number) => number
  private readonly getXPosition: (days: number) => number
  private readonly setEventHighlighted: (highlighted: boolean) => void
  // private readonly onMeasureComplete?: (anchorDays: number, targetDays: number) => void

  private readonly overlayGroup: SVGGElement
  private readonly rulerLine: SVGLineElement
  private readonly anchorDot: SVGCircleElement

  private readonly anchorDays: number
  private readonly anchorX: number
  private readonly anchorY: number
  private destroyed = false

  private readonly handleMouseMoveBound: (e: MouseEvent) => void
  private readonly handleClickBound: (e: MouseEvent) => void
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void
  private readonly handleContextMenuBound: (e: MouseEvent) => void

  constructor(options: TimeDistanceRulerOptions) {
    this.context = options.context
    this.svgEl = options.svgEl
    this.event = options.event
    this.getDayFromPosition = options.getDayFromPosition
    this.getXPosition = options.getXPosition
    this.setEventHighlighted = options.setEventHighlighted
    // this.onMeasureComplete = options.onMeasureComplete

    const svgPoint = this.clientToSvgPoint(options.clientX, 0)
    this.anchorDays = this.resolveAnchorDays(svgPoint.x)
    this.anchorX = this.getXPosition(this.anchorDays)
    this.anchorY = this.resolveAnchorY()

    this.overlayGroup = this.createSvgElement('g')
    this.overlayGroup.setAttribute('class', 'gt-time-ruler-layer')
    this.overlayGroup.setAttribute('pointer-events', 'none')

    this.rulerLine = this.createSvgElement('line')
    this.rulerLine.setAttribute('class', 'gt-time-ruler-line')
    this.rulerLine.setAttribute('x1', String(this.anchorX))
    this.rulerLine.setAttribute('y1', String(this.anchorY))
    this.rulerLine.setAttribute('x2', String(this.anchorX))
    this.rulerLine.setAttribute('y2', String(this.anchorY))

    this.anchorDot = this.createSvgElement('circle')
    this.anchorDot.setAttribute('class', 'gt-time-ruler-anchor')
    this.anchorDot.setAttribute('cx', String(this.anchorX))
    this.anchorDot.setAttribute('cy', String(this.anchorY))
    this.anchorDot.setAttribute('r', '4')

    this.overlayGroup.append(this.rulerLine, this.anchorDot)
    this.svgEl.appendChild(this.overlayGroup)

    this.handleMouseMoveBound = this.handleMouseMove.bind(this)
    this.handleClickBound = this.handleClick.bind(this)
    this.handleKeyDownBound = this.handleKeyDown.bind(this)
    this.handleContextMenuBound = this.handleContextMenu.bind(this)

    this.context.stateMachine.startMeasuring()
    this.setEventHighlighted(true)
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
    this.setEventHighlighted(false)
    this.overlayGroup.remove()
    this.context.stateMachine.stopMeasuring()
  }

  private resolveAnchorDays(clickSvgX: number): number {
    if (this.event.isTimeSpan) {
      const startX = this.getXPosition(this.event.startDay)
      const endX = this.getXPosition(this.event.endDay)
      const distToStart = Math.abs(clickSvgX - startX)
      const distToEnd = Math.abs(clickSvgX - endX)
      return distToEnd < distToStart ? this.event.endDay : this.event.startDay
    }
    return this.event.startDay
  }

  private resolveAnchorY(): number {
    // const eventEl = this.svgEl.querySelector<SVGGraphicsElement>(`[data-event-id="${this.event.id}"]`)
    // if (!eventEl) return 0
    const bbox = this.svgEl.getBoundingClientRect()
    return bbox.y + bbox.height / 2
  }

  private clientToSvgPoint(clientX: number, clientY: number): { x: number, y: number } {
    const rect = this.svgEl.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    const pt = this.clientToSvgPoint(e.clientX, e.clientY)
    this.rulerLine.setAttribute('x2', String(pt.x))
    this.rulerLine.setAttribute('y2', String(pt.y))
  }

  private handleClick(e: MouseEvent): void {
    e.preventDefault()
    e.stopPropagation()

    const pt = this.clientToSvgPoint(e.clientX, e.clientY)
    const targetDays = this.getDayFromPosition(pt.x)
    // this.onMeasureComplete?.(this.anchorDays, targetDays)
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

  private createSvgElement<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
    return window.document.createElementNS('http://www.w3.org/2000/svg', tag)
  }
}
