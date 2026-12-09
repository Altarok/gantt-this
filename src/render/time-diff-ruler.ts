import {ChartContext} from '../model/chart-context'
import {GanttItem} from '../types/event-types'
import {GanttRenderEngine} from './svg-drawer'
import {EventHighlightRenderer} from '../tooltip/event-highlight-renderer'

// export type TimeDistanceRulerOptions = {
//   context: ChartContext
//   svgEl: SVGSVGElement
//   clientX: number
//   getDayFromPosition: (x: number) => number
//   getXPosition: (days: number) => number
//   setEventHighlighted: (highlighted: boolean) => void
//   // onMeasureComplete?: (anchorDays: number, targetDays: number) => void
// }


/**
 * Ephemeral ruler overlay that measures time distance from a clicked event
 * anchor to the pointer and cleans up all listeners and DOM nodes on destroy.
 */
export class TimeDistanceRuler {
  private readonly svgEl: SVGSVGElement
  private readonly eventHighlightRenderer: EventHighlightRenderer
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
  private targetHtml: HTMLElement

  constructor(readonly renderEngine: GanttRenderEngine,
              readonly chartContext: ChartContext,
              readonly ganttEvent: GanttItem,
              readonly mouseEvent: MouseEvent) {
    this.targetHtml = mouseEvent.target as HTMLElement
    this.svgEl = this.targetHtml.closest('svg')!
    this.eventHighlightRenderer = new EventHighlightRenderer(this.chartContext, this.renderEngine, this.renderEngine.svgDrawerUtil)

    const svgPoint = this.clientToSvgPoint(mouseEvent.x, 0)
    this.anchorDays = this.resolveAnchorDays(svgPoint.x)
    this.anchorX = this.renderEngine.getXPosition(this.anchorDays)
    this.anchorY = this.resolveAnchorY(this.targetHtml)

    this.overlayGroup = this.renderEngine.view.upperHoverLayer

    // this.createSvgElement('g')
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

    this.chartContext.stateMachine.startMeasuring()
    this.eventHighlightRenderer.render(this.targetHtml, this.ganttEvent, this.svgEl)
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
    this.eventHighlightRenderer.destroy()
    this.overlayGroup.remove()
    this.chartContext.stateMachine.stopMeasuring()
  }

  private resolveAnchorDays(clickSvgX: number): number {
    if (this.ganttEvent.isTimeSpan) {
      const startX = this.renderEngine.getXPosition(this.ganttEvent.startDay)
      const endX = this.renderEngine.getXPosition(this.ganttEvent.endDay)
      const distToStart = Math.abs(clickSvgX - startX)
      const distToEnd = Math.abs(clickSvgX - endX)
      return distToEnd < distToStart ? this.ganttEvent.endDay : this.ganttEvent.startDay
    }
    return this.ganttEvent.startDay
  }

  private resolveAnchorY(targetHtml: HTMLElement): number {
    const bbox = targetHtml.getBoundingClientRect()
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

    // const pt = this.clientToSvgPoint(e.clientX, e.clientY)
    // const targetDays = this.getDayFromPosition(pt.x)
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
