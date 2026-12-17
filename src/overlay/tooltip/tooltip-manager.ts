import {HoverParent, HoverPopover} from 'obsidian'
import {GanttItem} from '../../data/types/event-types'
import {GanttRenderEngine} from '../../render/svg-drawer'
import {GanttChartView} from '../../view/gantt-chart-view'
import {SvgDrawerUtil} from '../../render/svg-drawer-util'
import {ChartContext} from '../../context/chart-context'
import {debug} from '../../util/debug'
import {SelfAligningHoverPopover} from './hover-popover'
import {VerticalLineRenderer} from './vertical-line-renderer'
import {EventHighlightRenderer} from './event-highlight-renderer'
import {Popup} from '../../overlay/popup'
import {TooltipContentBuilder} from './tooltip-content-builder'
import {resolveEventTarget} from '../../ctrl/event-target-resolver'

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
    if (this.chartCtx.stateMachine.isMeasuring && this.chartCtx.activeTimeDiffRuler) {
      return
    }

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

    if (evt.ctrlKey) { /* CTRL key is reserved for native file preview */
      // debug.log(`handleMouseOver -- show native preview`)
      if (!ganttItem.filepath) return debug.log(`handleMouseOver << event missing a link`)
      this.showNativePreview(evt, target, ganttItem.filepathWithHeader)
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
   */
  private getTargetAndMatchingEvent(mouseEvent: MouseEvent): { target: HTMLElement, ganttItem: GanttItem } | null {
    const target = mouseEvent.target as HTMLElement
    const ganttItem: GanttItem | undefined = resolveEventTarget(this.engine.drawnData, target, {allowEra: true})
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

  private get chartView(): GanttChartView {
    return this.engine.view
  }

}
