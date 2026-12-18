import {
  ControlKey,
  GanttChartSources,
  GroupOrCalendarSettings,
  LocalChartSettings,
  PluginSettings,
  RawChartInput
} from '../data/types/settings-types'
import {GanttItemDisplayTypeTimespans, GanttItemDisplayTypeTimestamp, ParsedDate} from '../data/types/event-types'
import {ChartContext} from './chart-context'
import {GanttError} from '../data/model/gantt-error'
import {CalendarConfig} from '../data/types/calendar-types'
import {DateParser} from '../data/parser/string-to-date-parser'

const OVERWRITABLE_KEYS = [
  /* General settings */ 'uxShowMoons', 'uxUseCalColorForCalAxis', 'uxMakeCalAxesSticky', 'uxScrollingWithMouseWheel',
  /* Toolbar settings */ 'uxMakeToolbarSticky', 'uxMoveToolbarBelowChart', 'showPanAndZoomButtonsInToolbar',
  /* Tooltip + hover effect settings */ 'mouseOverEventShowBox', 'uxHighlightRelatedEvents',
  'mouseOverEventShowVerticalLine', 'uxConnectRelatedEvents'
] as const

// const _GLOBAL_PASSTHROUGH_KEYS = [
//   'frontMatterProperty_gantt_this_optional', 'frontMatterProperty_event_time_start',
//   'frontMatterProperty_event_time_end', 'frontMatterProperty_event_time_of_day',
//   'frontMatterProperty_calendar_name', 'frontMatterProperty_gantt_this',
//   'frontMatterProperty_event_calendar', 'frontMatterProperty_event_color',
//   'frontMatterProperty_event_name', 'frontMatterProperty_event_group',
//   'frontMatterProperty_event_icon_name', 'frontMatterProperty_event_icon_color',
//   'frontMatterProperty_event_symbol', 'frontMatterProperty_note_header',
//   'frontMatterProperty_event_predecessors', 'frontMatterProperty_event_successors',
//   'defaultCalendar', 'defaultGroup', 'uxDefaultTimespanEventSymbol',
//   'uxDefaultTimestampEventSymbol', 'fallbackColorForIcons', 'fallbackColor',
//   'calendars', 'viewEventRowHeight', 'viewEventShapeHeight', 'viewEventIconHeight',
//   'uxVerticalLineEventWidth', 'showButtonsToHideGroups', 'uxVerticalOverlayColor',
//   'uxAddDaySuffixToTooltipTitle', 'rerenderCooldownSeconds',
//   'useFilenameAsFallbackStartDate', 'autoRestrictZoom', 'uxZoomButton', 'uxPanButton'
// ] as const
// type tGLOBAL_PASSTHROUGH_KEYS = typeof _GLOBAL_PASSTHROUGH_KEYS[number]

export class SettingsContext implements GanttChartSources {

  /**
   * Chart-related settings
   */
  local: LocalChartSettings

  /**
   * @param global plugin-wide global settings
   * @param rawChartInput chart-related user input
   */
  constructor(private readonly global: PluginSettings,
              readonly rawChartInput: RawChartInput) {
    this.local = {
      /* I/O sources */
      eventPath: rawChartInput.eventPath,
      eventPathSearchRecursive: rawChartInput.eventPathSearchRecursive,
      calendarPath: rawChartInput.calendarPath,
      calendarPathSearchRecursive: rawChartInput.calendarPathSearchRecursive,

      grpConfigs: {},
      calConfigs: {},
    }

    this.copyOverwritableGlobalSettings()
    this.updateGrpAndCalData()
  }

  /**
   * Copy global plugin settings to local chart settings when overwritable by toolbar dropdown.
   */
  copyOverwritableGlobalSettings(): void {
    for (const key of OVERWRITABLE_KEYS) this.local[key] = this.global[key]
  }

  // private fromGlobal<K extends tGLOBAL_PASSTHROUGH_KEYS & keyof PluginSettings>(key: K): PluginSettings[K] {
  //   return this.global[key]
  // }
  //
  // private localOrGlobal<K extends keyof LocalChartSettings & keyof PluginSettings>(key: K): PluginSettings[K] {
  //   return (this.local[key] as PluginSettings[K] | undefined) ?? this.global[key]
  // }

  updateGrpAndCalData(): void {
    this.local.grpConfigs = Object.fromEntries(this.global.groups.map(g => [g.id, {...g}]))
    this.local.calConfigs = Object.fromEntries(this.global.calendars.map(c => [c.id, {...c}]))
  }

  getGroupConfig(id: string): GroupOrCalendarSettings | undefined {
    return this.local.grpConfigs[id]
  }

  getOrCreateGroupConfig(id: string): GroupOrCalendarSettings {
    return (this.local.grpConfigs[id] ??= createFallbackGroupConfig(id))
  }

  getCalendarConfig(id: string): GroupOrCalendarSettings | undefined {
    return this.local.calConfigs[id]
  }

  get hasDateBounds(): boolean {
    return (this.local.lowerBoundDateParsed ?? this.local.centerHereDateParsed ?? this.local.upperBoundDateParsed) !== undefined
  }

  get lowerBoundDay(): number | undefined {
    return this.local.lowerBoundDateParsed?.days
  }

  get centerHereDay(): number | undefined {
    return this.local.centerHereDateParsed?.days
  }

  get upperBoundDay(): number | undefined {
    return this.local.upperBoundDateParsed?.days
  }

  get eventPath(): string {
    return this.local.eventPath ?? this.global.eventPath
  }

  get eventPathSearchRecursive() {
    return this.local.eventPathSearchRecursive ?? this.global.eventPathSearchRecursive
  }

  get calendarPath(): string {
    return this.local.calendarPath ?? this.global.calendarPath
  }

  get calendarPathSearchRecursive() {
    return this.local.calendarPathSearchRecursive ?? this.global.calendarPathSearchRecursive
  }

  get frontMatterProperty_gantt_this_optional(): boolean {
    return this.global.frontMatterProperty_gantt_this_optional
  }

  get frontMatterProperty_event_time_start(): string {
    return this.global.frontMatterProperty_event_time_start
  }

  get frontMatterProperty_event_time_end(): string {
    return this.global.frontMatterProperty_event_time_end
  }

  get frontMatterProperty_event_time_of_day(): string {
    return this.global.frontMatterProperty_event_time_of_day
  }

  get frontMatterProperty_calendar_name(): string {
    return this.global.frontMatterProperty_calendar_name
  }

  get frontMatterProperty_gantt_this(): string {
    return this.global.frontMatterProperty_gantt_this
  }

  get frontMatterProperty_event_calendar(): string {
    return this.global.frontMatterProperty_event_calendar
  }

  get frontMatterProperty_event_color(): string {
    return this.global.frontMatterProperty_event_color
  }

  get frontMatterProperty_event_name(): string {
    return this.global.frontMatterProperty_event_name
  }

  get frontMatterProperty_event_group(): string {
    return this.global.frontMatterProperty_event_group
  }

  get frontMatterProperty_event_icon_name(): string {
    return this.global.frontMatterProperty_event_icon_name
  }

  get frontMatterProperty_event_icon_color(): string {
    return this.global.frontMatterProperty_event_icon_color
  }

  get frontMatterProperty_event_symbol(): string {
    return this.global.frontMatterProperty_event_symbol
  }

  get frontMatterProperty_note_header(): string {
    return this.global.frontMatterProperty_note_header
  }

  get frontMatterProperty_event_predecessors(): string {
    return this.global.frontMatterProperty_event_predecessors
  }

  get frontMatterProperty_event_successors(): string {
    return this.global.frontMatterProperty_event_successors
  }

  get defaultCalendar(): string {
    return this.global.defaultCalendar
  }

  get defaultGroup(): string {
    return this.global.defaultGroup
  }

  get uxDefaultTimespanEventSymbol(): GanttItemDisplayTypeTimespans {
    return this.global.uxDefaultTimespanEventSymbol
  }

  get uxDefaultTimestampEventSymbol(): GanttItemDisplayTypeTimestamp {
    return this.global.uxDefaultTimestampEventSymbol
  }

  get fallbackColorForIcons(): string {
    return /* implement this.local.fallbackColorForIcons ?? */ this.global.fallbackColorForIcons
  }

  get fallbackColor(): string {
    return /* implement this.local.fallbackColor ?? */ this.global.fallbackColor
  }

  get calendars(): GroupOrCalendarSettings[] {
    return this.global.calendars
  }

  get viewEventRowHeight(): number {
    return /* implement this.local.viewEventRowHeight ?? */ this.global.viewEventRowHeight
  }

  get viewEventShapeHeight(): number {
    return /* implement this.local.viewEventShapeHeight ?? */ this.global.viewEventShapeHeight
  }

  get viewEventIconHeight(): number {
    return /* implement this.local.viewEventIconHeight ?? */ this.global.viewEventIconHeight
  }

  get uxVerticalLineEventWidth(): number {
    return /* implement this.local.uxVerticalLineEventWidth ?? */ this.global.uxVerticalLineEventWidth
  }

  get showPanAndZoomButtonsInToolbar(): boolean {
    return this.local.showPanAndZoomButtonsInToolbar ?? this.global.showPanAndZoomButtonsInToolbar
  }

  set showPanAndZoomButtonsInToolbar(b: boolean) {
    this.local.showPanAndZoomButtonsInToolbar = b
  }

  get showButtonsToHideGroups(): boolean {
    return /* implement this.local.showButtonsToHideGroups ?? */ this.global.showButtonsToHideGroups
  }

  get toolbarBelowChart(): boolean {
    return this.local.uxMoveToolbarBelowChart ?? this.global.uxMoveToolbarBelowChart
  }

  set toolbarBelowChart(b: boolean) {
    this.local.uxMoveToolbarBelowChart = b
  }

  get drawVerticalLineOnHover(): boolean {
    return this.local.mouseOverEventShowVerticalLine ?? this.global.mouseOverEventShowVerticalLine
  }

  set drawVerticalLineOnHover(b: boolean) {
    this.local.mouseOverEventShowVerticalLine = b
  }

  get highlightHoveredEvent(): boolean {
    return this.local.mouseOverEventShowBox ?? this.global.mouseOverEventShowBox
  }

  set highlightHoveredEvent(b: boolean) {
    this.local.mouseOverEventShowBox = b
  }

  get uxVerticalOverlayColor(): string {
    return /* implement this.local.uxVerticalOverlayColor ?? */ this.global.uxVerticalOverlayColor
  }

  get uxAddDaySuffixToTooltipTitle(): boolean {
    return /* implement this.local.uxAddDaySuffixToTooltipTitle ?? */ this.global.uxAddDaySuffixToTooltipTitle
  }

  get stickyCalAxes(): boolean {
    return this.local.uxMakeCalAxesSticky ?? this.global.uxMakeCalAxesSticky
  }

  set stickyCalAxes(b: boolean) {
    this.local.uxMakeCalAxesSticky = b
  }

  get stickyToolbar(): boolean {
    return this.local.uxMakeToolbarSticky ?? this.global.uxMakeToolbarSticky
  }

  set stickyToolbar(b: boolean) {
    this.local.uxMakeToolbarSticky = b
  }

  get showMoons(): boolean {
    return this.local.uxShowMoons ?? this.global.uxShowMoons
  }

  set showMoons(val: boolean) {
    this.local.uxShowMoons = val
  }

  get colorCodeCalendarAxes(): boolean {
    return this.local.uxUseCalColorForCalAxis ?? this.global.uxUseCalColorForCalAxis
  }

  set colorCodeCalendarAxes(val: boolean) {
    this.local.uxUseCalColorForCalAxis = val
  }

  get highlightRelatedEvents(): boolean {
    return this.local.uxHighlightRelatedEvents ?? this.global.uxHighlightRelatedEvents
  }

  set highlightRelatedEvents(b: boolean) {
    this.local.uxHighlightRelatedEvents = b
  }

  get drawArrows(): boolean {
    return this.local.uxConnectRelatedEvents ?? this.global.uxConnectRelatedEvents
  }

  set drawArrows(val: boolean) {
    this.local.uxConnectRelatedEvents = val
  }

  get scrollingWithMouseWheel(): boolean {
    return this.local.uxScrollingWithMouseWheel ?? this.global.uxScrollingWithMouseWheel
  }

  set scrollingWithMouseWheel(val: boolean) {
    this.local.uxScrollingWithMouseWheel = val
  }

  get moveEventsByTimeOfDay(): boolean {
    return this.local.uxRenderEventsAccordingToTimeOfDay ?? this.global.uxRenderEventsAccordingToTimeOfDay
  }

  get rerenderCooldownSeconds(): number {
    return /* this.local.uxRerenderCooldownSeconds ?? */ this.global.uxRerenderCooldownSeconds
  }

  get useFilenameAsFallbackStartDate(): boolean {
    return /* implement this.local.useFilenameAsFallbackStartDate ?? */ this.global.useFilenameAsFallbackStartDate
  }

  get autoRestrictZoom(): boolean {
    return /* implement this.local.autoRestrictZoom ?? */ this.global.autoRestrictZoom
  }

  get uxZoomButton(): ControlKey {
    return this.global.uxZoomButton
  }

  get uxPanButton(): ControlKey {
    return this.global.uxPanButton
  }


  /**
   * Call this AFTER parsing calendars!
   * @param  chartCtx
   */
  parseRawChartInput(chartCtx: ChartContext): void {

    const {local, rawChartInput} = this
    if (!rawChartInput.lowerBoundDate && !rawChartInput.centerHereDate && !rawChartInput.upperBoundDate) return

    const calendarID = rawChartInput.calendar ?? this.global.defaultCalendar
    const calendarConfig = chartCtx.calendarCache.get(calendarID)

    if (!calendarConfig) return chartCtx.addLog('noCalForChartBounds', {calendarID})

    if (rawChartInput.lowerBoundDate) local.lowerBoundDateParsed = this.parseCodeBlockDate(chartCtx, rawChartInput.lowerBoundDate, calendarConfig, 'lower bound')
    if (rawChartInput.centerHereDate) local.centerHereDateParsed = this.parseCodeBlockDate(chartCtx, rawChartInput.centerHereDate, calendarConfig, 'center here')
    if (rawChartInput.upperBoundDate) local.upperBoundDateParsed = this.parseCodeBlockDate(chartCtx, rawChartInput.upperBoundDate, calendarConfig, 'upper bound')
  }

  parseCodeBlockDate(chartCtx: ChartContext, date: string | number, calendarConfig: CalendarConfig, description: string): Pick<ParsedDate, 'days'> | undefined {
    try {
      if (typeof date === 'string') return DateParser.fromRawFrontmatter(date, calendarConfig)
      if (typeof date === 'number') return {days: date}
    } catch (err) {
      if (err instanceof GanttError) {
        err.message = `Invalid ${description}. ${err.message}`
        chartCtx.addErr(err)
      }
      return
    }

    /* Do not throw error, the other bounds may still work */
    chartCtx.addLog('illegalChartBoundFormat', {bound: description, date: String(date)})
    return
  }

}

/**
 * Creates an empty group definition. Used for groups not pre-defined by user.
 * @param id name of unknown group
 */
function createFallbackGroupConfig(id: string): GroupOrCalendarSettings {
  return {
    id,
    visible: true,
    unknown: true
  }
}
