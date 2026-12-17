import {Css} from '../data/constants'
import {ManualSvg} from '../svg/svg-icon-creator'
import {GanttChartModel} from '../data/model/gantt-chart-model'
import {ChartContext} from '../context/chart-context'
import {debug} from '../util/debug'
import {ColoredDateData} from '../data/types/calendar-types'
import {SettingsContext} from '../context/settings-context'
import {RawChartInput} from '../data/types/settings-types'

export class GanttChartView {
  chartContainer: HTMLDivElement
  private readonly toolbarCont: HTMLDivElement
  private readonly minimizedToolbarCont: HTMLDivElement

  private chartEventContainer!: HTMLDivElement
  private chartCalendarContainer!: HTMLDivElement
  eventSvg!: SVGSVGElement
  calendarSvg!: SVGSVGElement

  /** Group background colors + group badges   */
  private backgroundLayer!: SVGGElement
  /** Foreground. Everything else */
  private foregroundLayer!: SVGGElement
  /** Inside foregroundLayer: background grid elements */
  private gridLayer!: SVGGElement
  /** Inside foregroundLayer: data events */
  private dataLayer!: SVGGElement
  /** Inside foregroundLayer > dataLayer : era layer used for eras and vertical-line events */
  private eraLayer!: SVGGElement
  /** Inside foregroundLayer > dataLayer : layer used for mouse overlay (behind events) */
  private lowerHoverLayer!: SVGGElement
  private repeaterEventLayer!: SVGGElement
  /** Inside foregroundLayer > dataLayer : event layer used for other events */
  eventLayer!: SVGGElement
  /** For arrows and events and shapes around hovered events. */
  upperHoverLayer!: SVGGElement

  /** Inside foregroundLayer: calendars */
  private dynamicCalendarLayer!: SVGGElement
  private staticCalendarLayer!: SVGGElement

  private readonly clipId = `gantt-clip-${Math.random().toString(36).substring(2, 9)}`
  /** Prevent overflow rectangle */
  private clipRect!: SVGElement

  constructor(private readonly chartCtx: ChartContext,
              readonly container: HTMLElement,
              private readonly viewModel: GanttChartModel) {
    this.container.empty()
    this.container.addClass(Css.wrapper)

    this.addOptionalCodeBlockRestriction()

    const stickyCalAxes = chartCtx.settings.stickyCalAxes
    const stickyToolbar = chartCtx.settings.stickyToolbar
    const toolbarBelowChart = chartCtx.settings.toolbarBelowChart

    debug.log(`GanttChartView ** stickyCalAxes ${stickyCalAxes}, stickyToolbar ${stickyToolbar}, toolbarBelowChart ${toolbarBelowChart}`)

    if (toolbarBelowChart) {
      this.chartContainer = this.container.createDiv({cls: Css.chartContainer})
      this.toolbarCont = this.container.createDiv({cls: Css.toolbar.container})
      this.minimizedToolbarCont = this.container.createDiv({cls: Css.toolbar.minimized})
    } else {
      this.toolbarCont = this.container.createDiv({cls: Css.toolbar.container})
      this.minimizedToolbarCont = this.container.createDiv({cls: Css.toolbar.minimized})
      this.chartContainer = this.container.createDiv({cls: Css.chartContainer})
    }

    this.updateToolbarLayout()
    this.initiateChartContainerSubContainers()
  }

  public updateToolbarLayout() {
    const toolbarBelowChart = this.chartCtx.settings.toolbarBelowChart
    if (toolbarBelowChart) {
      this.container.prepend(this.chartContainer)
    } else {
      this.container.prepend(this.toolbarCont, this.minimizedToolbarCont)
    }

    this.makeToolbarSticky(this.chartCtx.settings.stickyToolbar)
  }

  /** Clear chart, not toolbar, and re-fill it with life */
  public redrawChart() {
    this.chartContainer.empty()
    this.initiateChartContainerSubContainers()
  }

  initiateChartContainerSubContainers() {
    this.chartEventContainer = this.chartContainer.createDiv({cls: 'gt-event-container'})
    this.eventSvg = this.chartEventContainer.createSvg('svg', {
      cls: Css.svg.canvas,
      attr: {height: this.viewModel.eventsAreaHeight.toString()}
    })

    ManualSvg.addArrowTipAsSvgDef(this.eventSvg)

    this.backgroundLayer = this.eventSvg.createSvg('g')
    this.foregroundLayer = this.eventSvg.createSvg('g')
    const defs = this.eventSvg.createSvg('defs')

    /* Dedicated grid container behind bars and points */
    const clipPath = defs.createSvg('clipPath', {attr: {id: this.clipId}})
    const eventsAreaHeight = this.viewModel.eventsAreaHeight
    this.clipRect = clipPath.createSvg('rect', {attr: {height: eventsAreaHeight}})

    this.gridLayer = this.foregroundLayer.createSvg('g')
    this.dataLayer = this.foregroundLayer.createSvg('g', {attr: {'clip-path': `url(#${this.clipId})`}})

    this.eraLayer = this.dataLayer.createSvg('g', {cls: Css.itemLayer.era})
    this.lowerHoverLayer = this.dataLayer.createSvg('g')
    this.repeaterEventLayer = this.dataLayer.createSvg('g', {cls: Css.itemLayer.repeater})
    this.eventLayer = this.dataLayer.createSvg('g')
    this.upperHoverLayer = this.dataLayer.createSvg('g')

    this.chartCalendarContainer = this.chartContainer.createDiv({cls: 'gt-calendar-container'})
    this.calendarSvg = this.chartCalendarContainer.createSvg('svg', {
      cls: Css.svg.canvas,
      attr: {height: this.viewModel.calendarAreaHeight.toString()}
    })

    this.dynamicCalendarLayer = this.calendarSvg.createSvg('g')
    this.staticCalendarLayer = this.calendarSvg.createSvg('g')
  }

  get clientWidth() {
    return this.container.clientWidth
  }

  clearEventLayer() {
    this.eraLayer.empty()
    this.repeaterEventLayer.empty()
    this.eventLayer.empty()
    this.clearHoverLayer()
  }

  private clearHoverLayer() {
    this.lowerHoverLayer.empty()
    this.upperHoverLayer.empty()
  }

  clearSelectiveHoverLayer(clearWhat: 'arrow' | 'highlight' | 'guide') {
    // debug.info(`clearSelectiveHoverLayer >> ${clearWhat}`)
    const selector = this.buildHoverSelector(clearWhat)
    if (!selector) return
    this.removeMatchingChildren(this.lowerHoverLayer, selector)
    this.removeMatchingChildren(this.upperHoverLayer, selector)
    this.removeMatchingChildren(this.dynamicCalendarLayer, selector)
  }

  private removeMatchingChildren(container: Element, selector: string) {
    container.querySelectorAll(selector).forEach(el => el.remove())
  }

  private buildHoverSelector(role: 'arrow' | 'highlight' | 'guide'): string | undefined {
    if (role === 'arrow') return `:scope > .${Css.tooltip.arrows}`
    if (role === 'highlight') return ':scope > .gt-item.symbol-hover, :scope > .gt-item.symbol-hover-related'
    if (role === 'guide') return `:scope > .gt-item.vertical-overlay`
    return /* slow-fail */
    // return `:scope > .${Css.tooltip.arrows}, :scope > .${Css.item.verticalOverlay}`
    // `, :scope > .gt-event-highlight, :scope > .gt-vertical-guide`
  }

  clearCalendarLayer(completeReset = false) {
    this.dynamicCalendarLayer.empty()
    if (completeReset) this.staticCalendarLayer.empty()
    this.gridLayer.empty()
  }

  clearGroupBackground() {
    this.backgroundLayer.empty()
  }

  drawGroupBackground(name: string, yOffset: number, height: number, isEvenGroup: boolean) {

    const groupG = this.backgroundLayer.createSvg('g')
    groupG.setAttribute('transform', `translate(0, ${yOffset})`)

    const cssClass = isEvenGroup ? Css.group.rowEven : Css.group.rowOdd
    /* const rect = */
    groupG.createSvg('rect', {cls: cssClass, attr: {width: this.clientWidth, height}})

    const badge = groupG.createSvg('rect', {cls: Css.group.badge, attr: {x: 10}})
    const label = groupG.createSvg('text', {cls: Css.group.text, attr: {x: 20, y: 17}})

    label.textContent = name.toUpperCase()
    const badgeWidth = this.chartCtx.textCache.getSvgWidth(label, name)
    badge.setAttribute('width', String(badgeWidth))
  }

  createCalAxisGroup(currentAxisYStart: number): SVGGElement {
    const g: SVGGElement = this.dynamicCalendarLayer.createSvg('g')
    g.setAttribute('transform', `translate(0, ${currentAxisYStart})`)
    return g
  }

  /**
   * @param calGroup
   * @param x1 on-screen coordinates
   * @param x2 on-screen coordinates
   * @param stroke the axis' color
   */
  drawCalAxisBaseline(calGroup: SVGGElement, x1: number, x2: number, stroke: string): void {
    calGroup.createSvg('line', {
      attr: {x1, y1: 0, x2, y2: 0, 'stroke-width': 2.5, stroke}
    })
  }

  /**
   * @param calGroup
   * @param x on-screen coordinate
   * @param stroke the axis' color
   */
  drawCalAxisCap(calGroup: SVGGElement, x: number, stroke: string): void {
    calGroup.createSvg('line', {
      cls: Css.axis.capMarker, attr: {x1: x, y1: -6, x2: x, y2: +6, 'stroke-width': 2.5, stroke}
    })
  }

  drawCalAxisTick(calGroup: SVGGElement, xPos: number, tickColor: string): void {
    calGroup.createSvg('line', {
      attr: {x1: xPos, y1: 0, x2: xPos, y2: 5, stroke: tickColor}
    })
  }

  drawCalAxisDate(calGroup: SVGGElement,
                  xPos: number,
                  date: string,
                  fill: string): void {
    const textSvg = calGroup.createSvg('text', {
      cls: Css.axis.text, attr: {x: xPos, y: 20, fill}
    })
    textSvg.textContent = date
  }

  /**
   * Renders a segmented, optionally signed date label onto a calendar axis group
   * using per-digit fill colors and `currentColor` for the sign and dot separators.
   */
  drawColouredCalAxisDate(calGroup: SVGGElement,
                          coloredDateData: ColoredDateData,
                          xPos: number): void {
    const textSvg = calGroup.createSvg('text', {
      cls: Css.axis.text, attr: {x: xPos, y: 20}
    })

    if (coloredDateData.sign) {
      const signTspan = textSvg.createSvg('tspan', {attr: {fill: 'currentColor'}})
      signTspan.textContent = coloredDateData.sign
    }

    coloredDateData.segments.forEach((segment, index) => {
      if (index > 0) {
        const dotTspan = textSvg.createSvg('tspan', {attr: {fill: 'currentColor'}})
        dotTspan.textContent = '.'
      }

      const digitTspan = textSvg.createSvg('tspan', {
        attr: {fill: segment.color ?? 'currentColor'},
      })
      digitTspan.textContent = String(segment.digit)
    })
  }

  /**
   * Draw vertical gridlines into dedicated grid container.
   * @param xPos on-screen coordinate
   * @param y2 height of event area
   */
  drawVerticalGridlineBehindEvents(xPos: number, y2: number): void {
    this.gridLayer.createSvg('line', {
      cls: Css.axis.gridline, attr: {x1: xPos, y1: 0, x2: xPos, y2}
    })
  }

  drawCalendarBadge(calBadgeTextContent: string, sourceFilePath: string, currentAxisYStart: number) {
    const badgeWidth = this.chartCtx.textCache.getWidth(calBadgeTextContent).toFixed(1)

    const badge = this.staticCalendarLayer.createSvg('rect', {
      cls: Css.axis.labelBadge, attr: {x: 8, y: currentAxisYStart + 7, width: badgeWidth}
    })

    const label = this.staticCalendarLayer.createSvg('text', {
      cls: Css.axis.label, attr: {x: 14, y: currentAxisYStart + 19}
    })
    label.textContent = calBadgeTextContent

    if (sourceFilePath) {
      this.chartCtx.plugin.registerDomEvent(badge as unknown as HTMLElement,
        'click', () => void this.chartCtx.openInNewTab(sourceFilePath)
      )
    }
  }

  setWidth(width: number) {
    this.clipRect.setAttribute('width', width.toString())
  }

  /**
   * Provides the primary scrollable container element used for event interactions and panning.
   * @param isMobile - Flag indicating whether the view is running on a mobile device
   * @returns The scrollable HTMLElement or null
   */
  getScrollableContainer(isMobile: boolean): HTMLElement | null {
    if (isMobile) return this.container.parentElement
    //
    // const activeWindow = this.eventSvg.ownerDocument.defaultView ?? window
    // const isPopout = activeWindow?.document.body.classList.contains('is-popout-window')
    // return isPopout
    // ? this.chartContainer
    // :
    //   this.container.parentElement
    return this.chartEventContainer
  }

  getLayerForEvent(isRepeaterEvent: boolean): SVGElement {
    return isRepeaterEvent ? this.repeaterEventLayer : this.eventLayer
  }

  findSvgElementById<T extends SVGElement = SVGElement>(id: string): T | null {
    const selector = `[data-id="${id}"]`
    return this.eventSvg.querySelector<T>(selector)
  }

  makeToolbarSticky(sticky: boolean) {
    if (sticky) {
      this.toolbarCont.addClass('is-sticky')
      this.minimizedToolbarCont.addClass('is-sticky')
    } else {
      this.toolbarCont.removeClass('is-sticky')
      this.minimizedToolbarCont.removeClass('is-sticky')
    }
  }

  /** Draws vertical dotted line when mouse hovers an event. */
  renderArrow(arrow: SVGPathElement): void {
    this.upperHoverLayer.appendChild(arrow)
  }

  /** Draws vertical dotted line when mouse hovers an event. */
  renderShapeAroundEvent(shape: SVGElement): void {
    this.upperHoverLayer.appendChild(shape)
  }

  /** Draws vertical dotted line when mouse hovers an event. */
  renderVerticalGuidesOverEvent(upper: SVGLineElement, lower: SVGLineElement): void {
    this.lowerHoverLayer.appendChild(upper)
    this.dynamicCalendarLayer.appendChild(lower)
  }

  /** Used by ToolbarView to create toolbar */
  get toolbarContainer(): HTMLDivElement {
    return this.toolbarCont
  }

  /** SVG Container for eras and vertical-line events. Behind all other layers in event area */
  get eraAndLineContainer(): SVGElement {
    return this.eraLayer
  }

  /** Used by ToolbarView to create minimize-toolbar-button */
  get minimizedToolbarContainer(): HTMLDivElement {
    return this.minimizedToolbarCont
  }

  /** Used by arrow drawer */
  get canvasDimensions(): DOMRect {
    return this.eventSvg.getBoundingClientRect()
  }

  /**
   * Event area height has to be set once after drawing everything or when height changes.
   * @param visibleHeight new value for event area height
   * @param totalHeight new value for event area height
   */
  setEventAreaContainerHeight(visibleHeight: number,
                              totalHeight: number) {
    this.chartEventContainer.style.height = `${visibleHeight}px`
    this.eventSvg.setAttribute('height', `${totalHeight}`)
  }

  private get settings(): SettingsContext {
    return this.chartCtx.settings
  }

  private addOptionalCodeBlockRestriction() {

    const codeBlockWrapper =
      this.container.closest<HTMLElement>('.cm-preview-code-block') ??
      this.container.parentElement
    if (!codeBlockWrapper) return

    const rawChartInput: RawChartInput = this.settings.rawChartInput
    const {width /* , height */} = rawChartInput

    if (width && /^\d+(px|%)$/.test(width)) {
      codeBlockWrapper.style.maxWidth = width
    }

    // if (height && /^\d+(px|%)$/.test(height)) {
    //   codeBlockWrapper.style.maxHeight = height
    // }

  }
}

