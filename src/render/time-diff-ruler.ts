import {ChartContext} from '../model/chart-context'
import {GanttItem} from '../types/event-types'
import {GanttRenderEngine} from './svg-drawer'
import {GanttChartView} from '../view/gantt-chart-view'
import {debug} from '../util/debug'
import {resolveEventTarget} from '../ctrl/event-target-resolver'

/**
 * Ephemeral ruler overlay that measures time distance from a clicked event
 * anchor to the pointer and cleans up all listeners and DOM nodes on destroy.
 */
export class TimeDistanceRuler {
  private readonly eventSvgLayer: SVGSVGElement
  private readonly eventSvgEl: SVGElement | undefined
  // private readonly eventHighlightRenderer: EventHighlightRenderer
  private readonly overlayGroup: SVGGElement
  private readonly rulerLine: SVGLineElement
  private readonly anchorDot: SVGCircleElement
  private readonly targetDot: SVGCircleElement
  private readoutEl: HTMLDivElement | null = null

  readonly anchorDays: number
  private readonly anchorX: number
  private readonly anchorY: number
  private targetX = 0
  private targetY = 0
  private destroyed = false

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
    this.anchorDays = this.resolveAnchorDays(this.ganttEvent, svgPoint.x)
    this.anchorX = this.renderEngine.getXPosition(this.anchorDays)
    this.anchorY = this.resolveAnchorY(svgPoint.y, this.eventSvgEl)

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

    this.targetDot = this.createSvgElement('circle')
    this.targetDot.setAttribute('class', 'gt-time-ruler-anchor')
    this.targetDot.setAttribute('cx', String(this.anchorX))
    this.targetDot.setAttribute('cy', String(this.anchorY))
    this.targetDot.setAttribute('r', '4')
    this.targetDot.setAttribute('visibility', 'hidden')

    this.overlayGroup.append(this.rulerLine, this.anchorDot, this.targetDot)
    this.view.eventLayer.append(this.overlayGroup)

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
    // this.eventHighlightRenderer.destroy()
    this.overlayGroup.remove()
    this.readoutEl?.remove()
    this.readoutEl = null
    // this.rulerLine.remove()
    // this.anchorDot.remove()
    this.chartCtx.stateMachine.stopMeasuring()
  }

  private resolveAnchorDays(ganttEvent: GanttItem, clickSvgX: number): number {
    if (ganttEvent.isTimeSpan) {
      const startX = this.renderEngine.getXPosition(ganttEvent.startDay)
      const endX = this.renderEngine.getXPosition(ganttEvent.endDay)
      const distToStart = Math.abs(clickSvgX - startX)
      const distToEnd = Math.abs(clickSvgX - endX)
      return distToEnd < distToStart ? ganttEvent.endDay : ganttEvent.startDay
    }
    return ganttEvent.startDay
  }

  private resolveAnchorY(fallbackSvgY: number, eventSvg?: SVGElement): number {
    if (!this.eventSvgLayer) return fallbackSvgY
    const bbox = eventSvg?.getBoundingClientRect()
    if (!bbox || !bbox.width && !bbox.height) return fallbackSvgY
    const svgRect = this.view.eventSvg.getBoundingClientRect()
    return (bbox.top - svgRect.top) + bbox.height / 2
  }

  private clientToSvgPoint(clientX: number, clientY: number): { x: number, y: number } {
    const rect = this.eventSvgLayer.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    }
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

  private get view(): GanttChartView {
    return this.renderEngine.view
  }


  private handleMouseMove(mouseEvent: MouseEvent): void {

    const targetHtml = mouseEvent.target as HTMLElement
    const targetEvent: GanttItem | undefined = resolveEventTarget(this.renderEngine.rawData, targetHtml, {allowEra: true})

    const svgPoint = this.clientToSvgPoint(mouseEvent.clientX, mouseEvent.clientY)
    let targetDays: number

    if (targetEvent) {

      const targetEventSvgEl = this.view.findSvgElementById<SVGElement>(targetEvent.id)
        ?? targetHtml?.closest<SVGElement>('[data-id]')
        ?? undefined

      targetDays = this.resolveAnchorDays(targetEvent, svgPoint.x)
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

    this.showTimeDiff(targetDays, targetEvent)

  }

  showTimeDiff(targetDays: number, targetEvent?: GanttItem) {

    this.readoutEl?.remove()

    // if (this.targetY > this.anchorY) {
    //   el.style.left = `${this.anchorX}px`
    //   el.style.bottom = `${this.anchorY}px`
    // } else {
    //   el.style.left = `${this.anchorX}px`
    //   el.style.top = `${this.anchorY}px`
    // }

    const el = createDistanceReadout(this.anchorDays, targetDays, targetEvent)
    const containerRect = this.view.chartContainer.getBoundingClientRect()
    const svgRect = this.eventSvgLayer.getBoundingClientRect()
    // const offsetX = svgRect.left - containerRect.left
    // const offsetY = svgRect.top - containerRect.top

    const left = (svgRect.left - containerRect.left) + this.targetX + 8
    const baseTop = (svgRect.top - containerRect.top) + this.targetY
    const isAboveAnchor = this.targetY < this.anchorY


    el.style.position = 'absolute'
    el.style.left = `${left}px`

    // el.style.left = `${offsetX + this.anchorX + 8}px`
    // el.style.top = `${offsetY + (this.targetY > this.anchorY ? this.targetY : this.anchorY) + 8}px`


    if (isAboveAnchor) {
      el.style.top = `${baseTop - 8}px`
      el.style.transform = 'translateY(-100%)'
    } else {
      el.style.top = `${baseTop + 8}px`
      el.style.transform = 'none'
    }
    this.readoutEl = el
    this.view.chartContainer.append(el)
  }
}

function createDistanceReadout(anchorDays: number,
                               targetDays: number,
                               targetEvent?: GanttItem): HTMLDivElement {

  debug.log(`createDistanceReadout >> ${anchorDays} -> ${targetDays}`)

  const el = window.document.createElement('div')
  el.addClass('gt-distance-readout')

  const deltaDays = Math.abs(targetDays - anchorDays)
  const direction = targetDays >= anchorDays ? '+' : '-'

  const textContent = `${direction}${deltaDays}d (${targetEvent ? targetEvent.name ?? targetEvent.id : ''})`
  el.textContent = textContent
  debug.log(`createDistanceReadout << ${textContent}`)
  return el
}
