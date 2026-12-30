import {GanttGroup} from '../data/types/settings-types'
import {
  GanttItem,
  GanttItemDisplayType,
  GanttItemDisplayTypeTimespans,
  GanttItemDisplayTypeTimestamp,
  isTimespan,
  isTimestamp
} from '../data/types/event-types'
import {CalendarColors, CalendarConfig, ColoredDateData} from '../data/types/calendar-types'
import {GanttEventManager} from '../ctrl/event-manager'
import {createGanttEventManager} from '../ctrl/event-manager-creator'
import {Priorities} from '../util/priority-util'
import {calculateMoonPositions} from '../calculations/moon-placing-calc'
import {expandRecurringEvents} from '../util/recurring-events'
import {GanttChartModel} from '../data/model/gantt-chart-model'
import {GanttChartView} from '../view/gantt-chart-view'
import {ChartContext} from '../context/chart-context'
import {SvgDrawerUtil} from './svg-drawer-util'
import {RedrawOption} from '../context/redraw-options'
import {debug} from '../util/debug'
import {MoonDrawData} from '../data/types/moon-types'
import {getCalendarColors} from '../util/calendar-utils'
import {LaneAssigner} from './vertical-lane-assigner'
import {StateMachine} from '../ctrl/state-machine'
import {DateFormatter} from "../data/parser/date-to-string-parser";
import {parseDaysToPositionalDateStringWithColor} from "../data/parser/day-to-positional-sdate-parser";

export class GanttRenderEngine {
  readonly svgDrawerUtil: SvgDrawerUtil
  private eventManager?: GanttEventManager
  private groups: GanttGroup[] = []
  private resizeObserver: ResizeObserver

  drawnData: GanttItem[] = []
  private lastWidth = -1

  constructor(private readonly chartCtx: ChartContext,
              public readonly view: GanttChartView,
              public rawData: GanttItem[],
              readonly viewModel: GanttChartModel) {
    this.svgDrawerUtil = new SvgDrawerUtil(this.chartCtx, this.view)
    this.calculateGlobalBounds()
    this.initLayout()
    this.redraw()
    this.handleResize(RedrawOption.Full)
    this.initEventListener()

    this.lastWidth = this.view.clientWidth
    this.resizeObserver = new ResizeObserver(() => {
      const newWidth = this.view.clientWidth ?? 0
      debug.log('>> resize')
      if (newWidth <= 0) {
        debug.log(`<< resize (short) newWidth = ${newWidth}`)
        return
      } else if (newWidth === this.lastWidth) {
        debug.log(`<< resize (short) ${this.lastWidth} == ${newWidth}`)
        return
      }
      this.handleResize(RedrawOption.ResizeContainer)
      debug.log(`<< resize (width) ${this.lastWidth} != ${newWidth}`)
      this.lastWidth = newWidth
    })
    this.resizeObserver.observe(this.view.chartContainer)
  }

  public updateData(reset: RedrawOption, newData: GanttItem[]) {
    if (reset.redrawEverything) this.view.updateToolbarLayout()
    this.viewModel.setRawContainerWidth(this.view.clientWidth)
    this.viewModel.updateSvgDrawerData()
    this.rawData = newData
    this.calculateGlobalBounds()
    this.initLayout()
    if (reset.redrawEverything) this.redraw()
    this.handleResize(reset)
    this.initEventListener()
  }

  private redraw() {
    this.view.redrawChart()
  }

  /*
   * TODO calculateGlobalBounds in GanttRenderEngine pushes into two arrays just
   *  to take Math.min and Math.max. Track minStart and maxEnd in a single pass instead.
   */
  private calculateGlobalBounds() {
    debug.log('calculateGlobalBounds >>')

    if (this.rawData.length === 0) {
      const todayDays = this.chartCtx.calendarCache.get(this.settings.defaultCalendar)?.today ?? 0
      this.viewModel.setDayRange(todayDays - 15, todayDays + 15)
      return
    }

    const startValues: number[] = []
    const endValues: number[] = []

    this.rawData.forEach((item) => {
      startValues.push(item.startDay)
      endValues.push(Math.max(item.startDay, item.endDay))
    })

    const lowerBound = Math.min(...startValues)
    const upperBound = Math.max(...endValues)
    const diff = upperBound - lowerBound

    const paddingDays = diff > 150 ? Math.floor(diff / 10) : 15
    this.viewModel.setDayRange(lowerBound - paddingDays, upperBound + paddingDays)
    debug.log('calculateGlobalBounds <<')
  }

  initLayout() {
    let activeItems: GanttItem[] = this.filterActiveEventData()

    this.viewModel.activeCalendarNames = Array.from(new Set(activeItems.map(d => d.calendarId)))
    this.viewModel.activeGroupNames = Array.from(new Set(activeItems.map(d => d.group || this.settings.defaultGroup)))

    Priorities.sortCalendarAxisByPriority(this.viewModel.activeCalendarNames, this.settings.local.calConfigs)
    Priorities.sortGroupAxisByPriority(this.viewModel.activeGroupNames, this.settings.local.grpConfigs)

    this.drawnData = expandRecurringEvents(this.chartCtx, this, activeItems, this.currRenderWidth)

    this.groups = []
    let currentYOffset = this.viewModel.margin.top

    if (this.viewModel.enableGrouping) {
      const groupedMap = new Map<string, GanttItem[]>()
      for (const name of this.viewModel.activeGroupNames) { /* groupNames is sorted! */
        groupedMap.set(name, [])
      }
      this.drawnData.forEach(item => {
        const gName = item.group || this.settings.defaultGroup
        if (!groupedMap.has(gName)) groupedMap.set(gName, [item])
        else groupedMap.get(gName)?.push(item)
      })

      groupedMap.forEach((items, groupName) => {
        const {sortedItems, totalLanes} = LaneAssigner.sortEventsIntoLanes(items)
        const groupContentLanes = totalLanes > 0 ? totalLanes : 0
        const groupHeight = groupContentLanes * this.viewModel.eventRowHeight + this.viewModel.activeGroupHeaderHeight
        this.groups.push({
          name: groupName,
          items: sortedItems,
          yOffset: currentYOffset,
          height: groupHeight,
          lanes: totalLanes
        })
        currentYOffset += groupHeight
      })
    } else {
      const {sortedItems, totalLanes} = LaneAssigner.sortEventsIntoLanes(this.drawnData)
      const groupContentLanes = totalLanes > 0 ? totalLanes : 0
      const groupHeight = groupContentLanes * this.viewModel.eventRowHeight
      this.groups.push({
        name: 'All',
        items: sortedItems,
        yOffset: currentYOffset,
        height: groupHeight,
        lanes: totalLanes
      })
      currentYOffset += groupHeight
    }

    /* Before going on, we have to sort groups by their respective priority */
    Priorities.fixGanttGroupPrioritySetupIfBroken(this.groups, this.settings.local.grpConfigs)

    this.viewModel.calculateTotalHeight(currentYOffset)
  }

  initEventListener(): void {
    if (this.eventManager) this.eventManager.destroy()
    this.eventManager = createGanttEventManager(this.chartCtx, this, this.svgDrawerUtil)
  }

  private handlePanOrZoom() {
    this.initLayout() /* -> Re-calculate repeating events */
    this.handleResize(RedrawOption.None) // false
  }

  private handleResize(redrawOption: RedrawOption) {
    debug.log(`Auto-refresh with options: ${redrawOption.toString()}`)

    this.viewModel.setRawContainerWidth(this.view.clientWidth)

    const currRenderWidth = this.currRenderWidth
    const lastRenderWidth = this.viewModel.getLastRenderWidth()

    if (currRenderWidth <= 0) return

    /*
     * Re-calculate current bounds after resize
     */
    if (redrawOption.changedWidth && lastRenderWidth > 0 && lastRenderWidth !== currRenderWidth) {
      /* 1. Berechne, welches absolute 'days' aktuell in der Mitte des Sichtfeldes liegt */
      const totalDaysSpan = this.viewModel.totalDaysSpan
      const oldCenterPixel = lastRenderWidth / 2

      /* Invertierte Formel von getXPosition, um 'centerDay' zu bestimmen: */
      const centerPercentage = (oldCenterPixel - this.viewModel.panTranslateX) / (lastRenderWidth * this.viewModel.zoomFactor)
      const centerDays = this.viewModel.minDays + (centerPercentage * totalDaysSpan)

      /* cache last width */
      this.viewModel.cacheCurrentRenderWidth()

      /* 3. Berechne das neue panTranslateX so, dass centerDays exakt in newRenderWidth / 2 liegt */
      const newCenterPercentage = (centerDays - this.viewModel.minDays) / totalDaysSpan
      this.viewModel.panTranslateX = (currRenderWidth / 2) - (newCenterPercentage * currRenderWidth * this.viewModel.zoomFactor)
    } else {
      this.viewModel.cacheCurrentRenderWidth()
    }

    if (redrawOption.resetZoomAndPan && this.settings.hasDateBounds) {
      /* Re-evaluate predefined bounds now that we have the true container width */
      this.transitionToPredefinedBounds()
    }

    this.view.setWidth(currRenderWidth)

    this.drawGroupBackgrounds()
    // try {
    this.renderData()
    this.drawAxes(redrawOption)
    // } catch (error) {
    // WNM #errorCache keep code
    // if (error instanceof Error) {
    //   debug.info('Error drawing axes:', error.message)
    //   debug.info(error.stack)
    // } else {
    //   debug.info('An unexpected error occurred:', error)
    // }
    // }

    if (redrawOption.changedHeight) this.calculateAndSetEventAreaHeight()
  }

  private calculateAndSetEventAreaHeight(): void {

    debug.info(`calculateAndSetEventAreaHeight >>`)

    /*
     * TODO break in split windows
     *
     * GanttRenderEngine.calculateAndSetEventAreaHeight): Resolves viewportHeight from
     * activeWindow (chartContainer.ownerDocument.defaultView ?? window), but queries .status-bar from window.document.
     */

    const activeWindow = this.view.chartContainer.ownerDocument.defaultView ?? window
    const viewportHeight = activeWindow.innerHeight
    const workspaceLeaf = this.view.container.closest('.workspace-leaf')
    const viewHeaderHeight = workspaceLeaf?.querySelector('.view-header')?.getBoundingClientRect().height ?? 0
    const basesHeaderHeight = workspaceLeaf?.querySelector('.bases-header')?.getBoundingClientRect().height ?? 0
    const statusBarHeight = window.document.querySelector('.status-bar')?.getBoundingClientRect().height ?? 0
    const toolbarHeight = this.view.toolbarContainer.offsetHeight || 0
    const calendarHeight = this.viewModel.calendarAreaHeight
    const actualHeight = this.calculateTotalChartHeight(true)
    const maxAllowed = Math.max(0, viewportHeight - viewHeaderHeight - basesHeaderHeight - toolbarHeight - calendarHeight - statusBarHeight)
    const finalHeight = Math.min(actualHeight, maxAllowed)

    // debug.info(`calculateAndSetEventAreaHeight -- scrollHeight: ${scrollHeight}`)
    debug.info(`calculateAndSetEventAreaHeight -- viewportH: ${viewportHeight}, viewHeaderH: ${viewHeaderHeight}, basesHeaderH: ${basesHeaderHeight},
     statusBarH: ${statusBarHeight}, toolbarH: ${toolbarHeight}, calendarH: ${calendarHeight}, actualH: ${actualHeight}, maxAllowed: ${maxAllowed}, finalH: ${finalHeight}`)
    this.view.setEventAreaContainerHeight(finalHeight, actualHeight)

    debug.info(`calculateAndSetEventAreaHeight << used final height: ${finalHeight}`)
  }

  private drawGroupBackgrounds() {
    this.view.clearGroupBackground()

    if (!this.viewModel.enableGrouping) return

    this.groups.forEach((g, i) => {
      const isEvenGroup = i % 2 === 0
      this.view.drawGroupBackground(g.name, g.yOffset, g.height, isEvenGroup)
    })
  }

  /**
   * Groups a swimlane group's items by lane index and sorts each lane's items
   * by their horizontal start position.
   *
   * @param group - The timeline group containing items to organize into lanes.
   * @returns A map from zero-based lane index to items sorted by start X coordinate.
   */
  private mapLaneItems(group: GanttGroup): Map<number, GanttItem[]> {
    const laneItemsMap = new Map<number, GanttItem[]>()
    group.items.forEach(item => {
      const lane = item.lane ?? 0
      if (!laneItemsMap.has(lane)) laneItemsMap.set(lane, [item])
      else laneItemsMap.get(lane)?.push(item)
    })
    laneItemsMap.forEach(items =>
      items.sort((a, b) => this.getXPosition(a.startDayWithTimeOfDay) - this.getXPosition(b.startDayWithTimeOfDay))
    )
    return laneItemsMap
  }

  renderData() {
    this.view.clearEventLayer()

    const firstYValue = this.viewModel.margin.top
    const totalChartHeight = this.calculateTotalChartHeight()

    const headerHeight = this.viewModel.activeGroupHeaderHeight

    this.groups.forEach(group => {
      const groupContentHeight = (group.lanes ?? 1) * this.viewModel.eventRowHeight
      const totalGroupHeight = headerHeight + groupContentHeight
      const groupYStart = group.yOffset + headerHeight

      const laneItemsMap: Map<number, GanttItem[]> = this.mapLaneItems(group)

      group.items.forEach((d: GanttItem) => {
        const lane = d.lane
        const laneY = groupYStart + (lane ?? 0) * this.viewModel.eventRowHeight
        const displayType: GanttItemDisplayType = d.displayType

        const x1 = this.getStartXPosition(d)

        if (isTimespan(displayType)) {

          const x2 = this.getEndXPosition(d)
          return this.drawTimeSpan(x1, Math.max(x1, x2), displayType, d, laneY, firstYValue, group, totalChartHeight, totalGroupHeight)

        } else if (isTimestamp(displayType)) {

          /* Calculate available width for timestamp text */
          const currentLaneItems = laneItemsMap.get(d.lane ?? 0) ?? []
          const currentIndex = currentLaneItems.indexOf(d)
          const nextItem = currentIndex !== -1 ? currentLaneItems[currentIndex + 1] : undefined
          const nextX = nextItem ? this.getStartXPosition(nextItem) : this.currRenderWidth
          const availableWidth = Math.max(0, nextX - x1 - 10) // 10px padding buffer
          return this.drawTimeStamp(x1, displayType, d, laneY, firstYValue, group, totalChartHeight, totalGroupHeight, availableWidth)
        }

      })
    })
  }

  private drawTimeSpan(xStart: number,
                       xEnd: number,
                       displayType: GanttItemDisplayTypeTimespans,
                       d: GanttItem,
                       laneY: number,
                       firstYValue: number,
                       group: GanttGroup,
                       totalChartHeight: number,
                       totalGroupHeight: number) {
    if (xStart > this.currRenderWidth || xEnd < 0) return
    const x1 = Math.max(xStart, -8)
    const x2 = Math.min(xEnd, this.currRenderWidth + 8)
    switch (displayType) {
      case 'bar':
        return this.svgDrawerUtil.drawBar(d, x1, x2, laneY + this.viewModel.eventRowHeightHalf)
      case 'era': {
        const {isNotInAGroup} = d
        const y: number = isNotInAGroup ? firstYValue : group.yOffset
        const height: number = isNotInAGroup ? totalChartHeight : totalGroupHeight
        return this.svgDrawerUtil.drawEra(d, x1, x2, y, height)
      }
    }
  }

  private drawTimeStamp(x1: number,
                        displayType: GanttItemDisplayTypeTimestamp,
                        d: GanttItem,
                        laneY: number,
                        firstYValue: number,
                        group: GanttGroup,
                        totalChartHeight: number,
                        totalGroupHeight: number,
                        availableWidth: number): void {
    const halfRowHeight = this.viewModel.eventRowHeightHalf

    switch (displayType) {
      case 'point':
        return this.svgDrawerUtil.drawPoint(d, x1, laneY + halfRowHeight, availableWidth)
      case 'box':
        return this.svgDrawerUtil.drawBox(d, x1, laneY + halfRowHeight, availableWidth)
      case 'vertical-line': {
        const {isNotInAGroup} = d
        const y: number = isNotInAGroup ? firstYValue : group.yOffset
        const height: number = isNotInAGroup ? totalChartHeight : totalGroupHeight
        return this.svgDrawerUtil.drawVerticalLine(d, x1, y, y + height)
      }
      case 'diamond':
        return this.svgDrawerUtil.drawDiamond(d, x1, laneY + halfRowHeight, availableWidth)
      case 'triangle':
        return this.svgDrawerUtil.drawTriangle(d, x1, laneY + halfRowHeight, availableWidth)
      case 'pentagon':
        return this.svgDrawerUtil.drawPentagon(d, x1, laneY + halfRowHeight, availableWidth)
      case 'star':
        return this.svgDrawerUtil.drawStar(d, x1, laneY + halfRowHeight, availableWidth)
      case 'hexagon':
        return this.svgDrawerUtil.drawHexagon(d, x1, laneY + halfRowHeight, availableWidth)
      case 'octagon':
        return this.svgDrawerUtil.drawOctagon(d, x1, laneY + halfRowHeight, availableWidth)
    }
  }

  calculateTotalChartHeight(evaluateInvisibleGroups = false) {
    return this.groups.reduce((acc, g: GanttGroup) => {

      if (evaluateInvisibleGroups) {
        const visible = this.settings.getGroupConfig(g.name)?.visible ?? false
        if (!visible) return acc
      }

      const content = (g.lanes ?? 1) * this.viewModel.eventRowHeight
      return acc + this.viewModel.activeGroupHeaderHeight + content
    }, 0)
  }

  private drawAxes(reset: RedrawOption) {
    debug.log('drawAxes >>')
    this.view.clearCalendarLayer(reset.redrawEverything)

    const itemsAreaHeight = this.viewModel.eventsAreaHeight

    this.viewModel.stepDays = this.tickStepInDays

    const startDaysValue = Math.floor(this.viewModel.minDays / this.viewModel.stepDays) * this.viewModel.stepDays - this.viewModel.stepDays
    const endDaysValue = Math.ceil(this.viewModel.maxDays / this.viewModel.stepDays) * this.viewModel.stepDays + this.viewModel.stepDays

    this.viewModel.activeCalendarNames.forEach((calType, index) => {
      const currentAxisYStart = index * this.viewModel.calendarAxisRowHeight

      this.viewModel.drawnCals[calType] = {
        y1: currentAxisYStart,
        y2: currentAxisYStart + this.viewModel.calendarAxisRowHeight - 1
      }

      /* Layer 1: Ticks, baseline, and dates (rendered underneath) */
      const ticksG = this.view.createCalAxisGroup(currentAxisYStart)

      let lastTextX = -999
      const calendarConfig: CalendarConfig | undefined = this.chartCtx.calendarCache.get(calType)
      if (!calendarConfig) return // continue to next axis

      const calBadgeTextContent = calendarConfig.displayName ?? calendarConfig.name ?? calType
      const calendarColors: CalendarColors = getCalendarColors(this.settings.colorCodeCalendarAxes,
        calendarConfig.colors, this.settings.getCalendarConfig(calType))

      const calStart = calendarConfig.startDay as number ?? -Infinity
      const calEnd = calendarConfig.endDay as number ?? Infinity

      /* Skip rendering, if current view is completely outside of calendar's lifetime */
      if (endDaysValue < calStart || startDaysValue > calEnd) return

      /* Clamp rendering bounds to calendar lifetime */
      const absoluteStartDay = Math.max(startDaysValue, calStart)
      const absoluteEndDay = Math.min(endDaysValue, calEnd)

      const pixelsPerDay = (this.currRenderWidth / (this.viewModel.totalDaysSpan)) * this.viewModel.zoomFactor
      const visibleMinDays = this.viewModel.minDays + (-this.viewModel.panTranslateX / pixelsPerDay)
      const visibleMaxDays = visibleMinDays + (this.currRenderWidth / pixelsPerDay)

      const effectiveStartDay = Math.max(startDaysValue, calStart, visibleMinDays - 1)
      const effectiveEndDay = Math.min(endDaysValue, calEnd, visibleMaxDays + 1)

      const startX = effectiveStartDay <= visibleMinDays ? 0 : this.getXPosition(effectiveStartDay)
      const endX = effectiveEndDay >= visibleMaxDays ? this.currRenderWidth : this.getXPosition(effectiveEndDay)

      if (calendarColors.axis !== 'none') {
        this.view.drawCalAxisBaseline(ticksG, startX, endX, calendarColors.axis)

        /* Draw start cap marker (if in visible range) */
        if (calendarConfig.startDay && calendarConfig.startDay as number >= startDaysValue) {
          this.view.drawCalAxisCap(ticksG, startX, calendarColors.axis)
        }

        /* Draw end cap marker (if in visible range) */
        if (calendarConfig.endDay !== undefined && calendarConfig.endDay as number <= endDaysValue) {
          this.view.drawCalAxisCap(ticksG, endX, calendarColors.axis)
        }
      }
      // if (!calBadgeTextContent && calendarConfig?.name) {
      //   const labelX = (startX + endX) / 2
      //   const title = Util.createSVGElement('text', Css.axis.calReignTitle, {
      //     x: labelX, y: -10, 'text-anchor': 'middle', fill: 'currentColor'
      //   })
      //   title.textContent = calendarConfig.name
      //   ticksG.appendChild(title)
      // }

      let tickStep = this.viewModel.stepDays

      const loopStartDay = Math.max(absoluteStartDay, Math.floor(effectiveStartDay / tickStep) * tickStep - tickStep) + 1
      const loopEndDay = Math.min(absoluteEndDay, Math.ceil(effectiveEndDay / tickStep) * tickStep + tickStep)

      for (let currDays = loopStartDay; currDays <= loopEndDay; currDays += tickStep) {
        if (currDays < effectiveStartDay - 1) continue
        if (currDays > effectiveEndDay + 1) break
        const xPos = this.getXPosition(currDays)
        if (xPos < 0 || xPos > this.currRenderWidth) continue

        if (index === 0 /* -> first calendar */) {
          this.view.drawVerticalGridlineBehindEvents(xPos, itemsAreaHeight)
        }

        if (calendarColors.ticks !== 'none') {
          this.view.drawCalAxisTick(ticksG, xPos, calendarColors.ticks)
        }

        if (calendarColors.dates !== 'none' && xPos - lastTextX > 80) {
          if (calendarConfig.type === 'positional' && calendarConfig.positionalDetails.colorAxisDates) {
            const coloredDateData: ColoredDateData | null = parseDaysToPositionalDateStringWithColor(currDays, calendarConfig)
            if (coloredDateData) this.view.drawColouredCalAxisDate(ticksG, coloredDateData, xPos)
            lastTextX = xPos
          } else {
            const dateString = DateFormatter.forAxis(currDays, calendarConfig,
              {
                hideDays: this.viewModel.hideDays,
                hideMonths: this.viewModel.hideMonths,
                hideWeekdays: this.viewModel.hideDays
              }
            )
            this.view.drawCalAxisDate(ticksG, xPos, dateString, calendarColors.dates)
            lastTextX = xPos
          }
        }
      }

      if (this.settings.showMoons && calendarConfig.moons) {
        const moonDrawData: MoonDrawData = calculateMoonPositions(this, calendarConfig, startDaysValue, endDaysValue,
          effectiveStartDay, effectiveEndDay, this.currRenderWidth)
        this.svgDrawerUtil.drawMoons(moonDrawData, ticksG)
      }

      if (reset.redrawEverything && calBadgeTextContent) {
        this.view.drawCalendarBadge(calBadgeTextContent.toUpperCase(), calendarConfig.link, currentAxisYStart)
      }
    })
    debug.log('drawAxes <<')
  }

  /**
   * Triggered manually by clicking button.
   */
  resetZoomAndPan() {
    if (this.stateMachine.isDragging) return
    this.viewModel.resetPanAndZoom()
    this.handleResize(RedrawOption.ResetZoomAndPan)
  }

  /**
   * @param factor value >1 zooms in, value <1 zooms out
   * @param focusX optional x value to zoom on
   */
  zoom(factor: number, focusX?: number) {
    if (Math.abs(1 - factor) < 0.01) return // ignore micro-pinch zooms

    const renderWidth = this.currRenderWidth
    if (this.stateMachine.isDragging || renderWidth <= 1) return
    if (this.settings.autoRestrictZoom) {
      if (factor < 1 && this.viewModel.zoomFactor < 0.5) /* No zoom-out when already min */
        return
      else if (factor > 1) { /* No zoom-in when already max */
        const daysSpan = (this.viewModel.totalDaysSpan) / this.viewModel.zoomFactor
        if (daysSpan <= 4) return
      }
    }

    const centerX = focusX ?? renderWidth / 2

    const oldScale = this.viewModel.zoomFactor
    let newScale = oldScale * factor
    if (this.settings.autoRestrictZoom) {
      if (newScale < 0.5) newScale = 0.5  /* Prevent further zoom-out when already min */
    }

    this.updateWhichDateElementsToHide()

    /* Focal point zoom: adjust translateX so center point stays pinned */
    const pX = centerX - (centerX - this.viewModel.panTranslateX) * (newScale / oldScale)
    this.viewModel.setPanAndZoom(pX, 0, newScale)
    this.handlePanOrZoom()
  }

  private updateWhichDateElementsToHide() {
    const updatedTickStepInDays = this.tickStepInDays
    this.viewModel.updateWhichDateElementsToHide(updatedTickStepInDays)
  }

  /**
   * Shift view left or right.
   * @param percentage - positive number shifts view right, negative number shifts view left
   */
  panRelative(percentage: number) {
    if (this.stateMachine.isDragging) return /* Triggered by buttons */
    this.viewModel.panTranslateX += this.currRenderWidth * percentage
    this.handlePanOrZoom()
  }

  panDiff(shift: number) {
    this.viewModel.panTranslateX += shift
    this.handlePanOrZoom()
  }

  panAbsoluteX(value: number) {
    this.viewModel.panTranslateX = value
    this.handlePanOrZoom()
  }

  updateViewAfterToggle() {
    this.initLayout()
    this.redraw()
    this.initEventListener()
    this.handleResize(RedrawOption.None)
  }

  public destroy() {
    this.resizeObserver.disconnect()
    this.eventManager?.destroy()
  }

  private transitionToPredefinedBounds(): void {

    const lower = this.settings.lowerBoundDay
    const upper = this.settings.upperBoundDay
    const center = this.settings.centerHereDay

    const totalRange = this.viewModel.totalDaysSpan
    if (totalRange <= 0) {
      this.viewModel.resetPanAndZoom()
      return
    }

    const renderWidth = this.currRenderWidth

    /* Case A: Predefined min and/or max bounds supplied */
    if (lower !== undefined || upper !== undefined) {
      const targetMin = lower ?? this.viewModel.minDays
      const targetMax = upper ?? this.viewModel.maxDays
      const targetRange = targetMax - targetMin

      if (targetRange > 0) {
        this.viewModel.zoomFactor = totalRange / targetRange
        /* Pixel position of targetMin at scale 1: */
        const minXAtScale1 = ((targetMin - this.viewModel.minDays) / totalRange) * renderWidth
        /* Shift targetMin to pixel X = 0 under the new zoomScale: */
        this.viewModel.panTranslateX = -(minXAtScale1 * this.viewModel.zoomFactor)
        return
      }
    }

    /* Case B: Single center point specified */
    if (center !== undefined) {
      const currentScale = this.viewModel.zoomFactor > 0 ? this.viewModel.zoomFactor : 1
      this.viewModel.zoomFactor = currentScale

      const centerXAtScale1 = ((center - this.viewModel.minDays) / totalRange) * renderWidth
      const centerXZoomed = centerXAtScale1 * currentScale

      /* Center the target day in the middle of renderWidth: */
      this.viewModel.panTranslateX = (renderWidth / 2) - centerXZoomed
      return
    }

    /* Default: Full view reset */
    this.viewModel.resetPanAndZoom()
  }

  /**
   * Day -> Pixel
   */
  getXPosition(days: number): number {
    if (this.viewModel.maxDays <= this.viewModel.minDays) return this.viewModel.panTranslateX // fail-safe

    const renderWidth = this.currRenderWidth
    const percentage = (days - this.viewModel.minDays) / (this.viewModel.totalDaysSpan)
    return (percentage * renderWidth * this.viewModel.zoomFactor) + this.viewModel.panTranslateX
  }

  /**
   * Pixel -> Day
   * Converts an SVG x-coordinate back into the corresponding day offset.
   *
   *     @param x - Horizontal coordinate within the chart SVG space
   */
  getDayFromPosition(x: number): number {
    if (this.viewModel.maxDays <= this.viewModel.minDays) return this.viewModel.minDays

    const scaledWidth = this.currRenderWidth * this.viewModel.zoomFactor
    if (scaledWidth === 0) return this.viewModel.minDays

    const percentage = (x - this.viewModel.panTranslateX) / scaledWidth
    return Math.round(this.viewModel.minDays + (percentage * this.viewModel.totalDaysSpan))
  }

  /**
   * Pixel -> Group index
   * Converts an SVG y-coordinate back into the corresponding group index.
   *
   * @param y - Vertical coordinate within the chart SVG space
   */
  getGroupFromPosition(y: number): string | undefined {
    const groups = this.viewModel.activeGroupNames
    if (!groups || groups.length === 0) return

    const scaledRowHeight = this.viewModel.calendarAxisRowHeight
    if (scaledRowHeight <= 0) return

    const relativeY = y - this.viewModel.panTranslateY
    const index = Math.floor(relativeY / scaledRowHeight)

    if (index < 0 || index >= groups.length) return
    return groups[index] ?? undefined
  }

  getStartXPosition(event: GanttItem): number {
    return this.settings.moveEventsByTimeOfDay ? this.getXPosition(event.startDayWithTimeOfDay) : this.getXPosition(event.startDay)
  }

  getEndXPosition(event: GanttItem): number {
    return this.settings.moveEventsByTimeOfDay ? this.getXPosition(event.endDayWithTimeOfDay) : this.getXPosition(event.endDay)
  }

  filterActiveEventData(): GanttItem[] {
    this.viewModel.addDistinctCalendar(this.settings.defaultCalendar)
    this.viewModel.addDistinctGroup(this.settings.defaultGroup)

    return this.rawData.filter(d => {

      const eventCalendar = d.calendarId || this.settings.defaultCalendar
      const eventGroup = d.group || this.settings.defaultGroup

      this.viewModel.addDistinctCalendar(eventCalendar)
      this.viewModel.addDistinctGroup(eventGroup)

      const cal = this.settings.getCalendarConfig(eventCalendar)
      const grp = this.settings.getOrCreateGroupConfig(eventGroup)

      /* Undefined groups or calendars are accepted! */
      if (!grp.visible || cal?.visible === false) return false

      if (isTimespan(d.displayType)) switch (d.displayType) {
        case 'bar':
          return this.viewModel.showBars
        case 'era':
          return this.viewModel.showEras
      } else if (isTimestamp(d.displayType)) return this.viewModel.showPoints
      else return false
    })
  }

  private get tickStepInDays(): number {
    return Math.max(1, Math.floor(this.viewModel.totalDaysSpanRelativeToZoom / (this.currRenderWidth / 120)))
  }

  private get currRenderWidth() {
    return this.viewModel.getCurrRenderWidth()
  }

  private get settings() {
    return this.chartCtx.settings
  }

  private get stateMachine(): StateMachine {
    return this.chartCtx.stateMachine
  }

}
