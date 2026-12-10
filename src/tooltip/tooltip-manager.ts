import {HoverParent, HoverPopover} from 'obsidian'
import {EventId, GanttItem} from '../types/event-types'
import {GanttRenderEngine} from '../render/svg-drawer'
import {GanttChartView} from '../view/gantt-chart-view'
import {SvgDrawerUtil} from '../render/svg-drawer-util'
import {ChartContext} from '../model/chart-context'
import {debug} from '../util/debug'
import {SelfAligningHoverPopover} from './hover-popover'
import {VerticalLineRenderer} from './vertical-line-renderer'
import {EventHighlightRenderer} from './event-highlight-renderer'
import {Popup} from '../util/popup'
import {TooltipContentBuilder} from './tooltip-content-builder'

export default class TooltipManager implements HoverParent {
  hoverPopover: HoverPopover | null = null
  private lastHoverTarget: HTMLElement | null = null
  private verticalLineRenderer: VerticalLineRenderer
  private eventHighlightRenderer: EventHighlightRenderer
  private tooltipContentBuilder: TooltipContentBuilder

  private readonly boundMouseOver: (evt: MouseEvent) => void

  constructor(private readonly chartCtx: ChartContext,
              private readonly engine: GanttRenderEngine,
              svgDrawerUtil: SvgDrawerUtil) {
    this.verticalLineRenderer = new VerticalLineRenderer(chartCtx, engine)
    this.eventHighlightRenderer = new EventHighlightRenderer(chartCtx, engine, svgDrawerUtil)
    this.tooltipContentBuilder = new TooltipContentBuilder(chartCtx, engine)

    this.boundMouseOver = (evt: MouseEvent) => this.handleMouseOver(evt)
    this.engine.view.container.addEventListener('mouseover', this.boundMouseOver)
  }

  public destroy() {
    this.engine.view.container.removeEventListener('mouseover', this.boundMouseOver)
    this.verticalLineRenderer?.destroy()
    this.eventHighlightRenderer?.destroy()
    this.hideTooltip('destroy')
  }

  private handleMouseOver(evt: MouseEvent): void {
    // debug.log(`handleMouseOver >> ${evt.x},${evt.y}`)
    let hoverData: { target: HTMLElement, ganttItem: GanttItem } | null = this.getTargetAndMatchingEvent(evt)
    if (!hoverData) {
      // debug.log(`handleMouseOver << no target`)
      this.hideTooltip('no target')
      return
    }

    const {target, ganttItem} = hoverData

    /* At THIS point we decided to really show a tooltip */
    if (this.lastHoverTarget) delete this.lastHoverTarget.dataset.hasPopover
    this.lastHoverTarget = target
    target.dataset.hasPopover = 'true' // mark element to not duplicate popover on internal mouse moves

    this.renderEventHighlights(target, ganttItem)

    if (this.chartCtx.stateMachine.isMeasuring && this.chartCtx.activeTimeDiffRuler) {

      this.showTimeDiff(evt, target, ganttItem)

    } else if (evt.ctrlKey) { /* CTRL key is reserved for native file preview */
      // debug.log(`handleMouseOver -- show native preview`)
      if (!ganttItem.link) return debug.log(`handleMouseOver << event missing a link`)
      this.showNativePreview(evt, target, ganttItem.link)
    } else {
      // debug.log(`handleMouseOver -- show tooltip`)
      this.renderTooltip(target, ganttItem)
    }

    // debug.log(`handleMouseOver <<`)
  }

  private renderTooltip(target: HTMLElement, ganttItem: GanttItem): void {
    try {
      /* create single popover and populate/position it once in onload */
      const popover = new SelfAligningHoverPopover(this, target, ganttItem,
        this.chartView.container.getBoundingClientRect(),
        (item, el) => this.tooltipContentBuilder.render(el, item)
      )

      popover.hoverEl.addEventListener('mouseleave', () => {
        /* Reset marker when popover closes/leaves */
        this.hideTooltip('mouse leave')
        delete target.dataset.hasPopover
      })
    } catch (err) {
      Popup.nok('Failed to show tooltip', err)
    }
  }

  /**
   * Highlights hovered event, related events, renders arrows to connect them.
   * @param target
   * @param ganttItem
   */
  private renderEventHighlights(target: HTMLElement, ganttItem: GanttItem) {

    /* No love for era events */
    if (ganttItem.displayType === 'era') return

    /* Search for SVG */
    const eventSvg: SVGSVGElement | null = target.closest('svg')
    if (!eventSvg) return

    this.clearEventHighlights()

    this.verticalLineRenderer.render(target, ganttItem, eventSvg)
    this.eventHighlightRenderer.render(target, ganttItem, eventSvg)
  }

  private clearEventHighlights() {
    this.verticalLineRenderer.destroy()
    this.eventHighlightRenderer.destroy()
  }

  /**
   * Try to find HTML element under mouse cursor.
   *
   * TODO move to `resolveEventTarget`
   *
   * @param evt mouse event
   */
  private getTargetAndMatchingEvent(evt: MouseEvent): { target: HTMLElement, ganttItem: GanttItem } | null {
    const target = evt.target as HTMLElement // Find the closest task element (works for SVG rects or HTML bars)
    if (!target) return this.hideTooltip('target missing')
    if (!target.hasAttribute('data-id')) return this.hideTooltip('not data-id') // is it a gantt chart with data?
    const id = target.getAttribute('data-id') // extract data ID (unique)
    if (!id) return this.hideTooltip('data-id is null')
    const ganttItem: GanttItem | undefined = this.getEventById(id)
    if (!ganttItem) return this.hideTooltip('target not a GanttItem')
    if (target.dataset.hasPopover === 'true') return this.hideTooltip('target already has a popover') // already hovering said target?
    return {target, ganttItem}
  }

  private showNativePreview(event: MouseEvent, target: HTMLElement, linktext: string): void {
    try {
      this.chartCtx.workspace.trigger('hover-link', {
        event, target, linktext, source: 'gantt-this', hoverParent: this.engine.view.container,
      })
    } catch (err) {
      Popup.nok('Failed to show native preview', err)
    }
  }

  /**
   * Clean up if mouse drifted off a data element onto empty SVG space
   */
  hideTooltip(_msg: string): null {
    // debug.info(`hideTooltip >> ${_msg}`)
    if (this.lastHoverTarget) delete this.lastHoverTarget.dataset.hasPopover
    this.verticalLineRenderer.destroy()
    this.eventHighlightRenderer.destroy()
    return null
  }

  private getEventById(id: EventId): GanttItem | undefined {
    return this.engine.drawnData.find(d => d.id === id) // is it a GanttItem?
  }

  private get chartView(): GanttChartView {
    return this.engine.view
  }


  private showTimeDiff(mouseEvent: MouseEvent, target: HTMLElement, targetEvent: GanttItem) {

    const anchorDays = this.chartCtx.activeTimeDiffRuler!.anchorDays
    const currentDays = targetEvent.startDay

    const el = createDistanceReadout(anchorDays, targetEvent, currentDays)
    const containerRect = this.chartView.chartContainer.getBoundingClientRect()
    el.style.position = 'absolute'
    el.style.left = `${mouseEvent.clientX - containerRect.left + 12}px`
    el.style.top = `${mouseEvent.clientY - containerRect.top + 12}px`
    this.chartView.chartContainer.append(el)

  }
}

function createDistanceReadout(anchorDays: number,
                               targetEvent: GanttItem,
                               currentDays: number): HTMLDivElement {

  debug.log(`createDistanceReadout >> ${anchorDays} -> ${currentDays}`)

  const el = window.document.createElement('div')
  el.addClass('gt-distance-readout')

  const targetDays = currentDays ?? targetEvent.startDay
  const deltaDays = Math.abs(targetDays - anchorDays)
  const direction = targetDays >= anchorDays ? '+' : '-'

  const textContent = `${direction}${deltaDays}d (${targetEvent.name ?? targetEvent.id})`
  el.textContent = textContent
  debug.log(`createDistanceReadout << ${textContent}`)
  return el
}
