import {beforeEach, describe, expect, it, vi} from 'vitest'
import {SettingsContext} from '../src/context/settings-context'
import {LocalChartSettings, PluginSettings, RawChartInput} from '../src/data/types/settings-types'
import {ChartContext} from '../src/context/chart-context'
import {GanttError} from '../src/data/model/gantt-error'
import {DateParser} from '../src/data/parser/string-to-date-parser'
import {TestCalendarConfigs} from './test-configs'
import {CalendarConfig} from "../src/data/types/calendar-types";

function makeGlobalSettings(overrides: Partial<PluginSettings> = {}): PluginSettings {
  return {
    eventPath: 'events',
    eventPathSearchRecursive: true,
    calendarPath: 'calendars',
    calendarPathSearchRecursive: false,
    groups: [
      {id: 'g1', visible: true},
      {id: 'g2', visible: false}
    ],
    calendars: [
      {id: 'gregorian', visible: true},
      {id: 'mayan', visible: true}
    ],
    defaultCalendar: 'gregorian',
    defaultGroup: 'g1',
    uxShowMoons: true,
    uxUseCalColorForCalAxis: false,
    uxMakeCalAxesSticky: true,
    uxScrollingWithMouseWheel: false,
    uxMakeToolbarSticky: true,
    uxMoveToolbarBelowChart: false,
    showPanAndZoomButtonsInToolbar: true,
    mouseOverEventShowBox: true,
    uxHighlightRelatedEvents: false,
    mouseOverEventShowVerticalLine: true,
    uxConnectRelatedEvents: false,
    uxRenderEventsAccordingToTimeOfDay: false,
    uxRerenderCooldownSeconds: 1,
    useFilenameAsFallbackStartDate: false,
    autoRestrictZoom: false,
    uxZoomButton: 'Alt',
    uxPanButton: 'Shift',
    fallbackColor: '#000000',
    fallbackColorForIcons: '#ffffff',
    viewEventRowHeight: 28,
    viewEventShapeHeight: 16,
    viewEventIconHeight: 16,
    uxVerticalLineEventWidth: 2,
    showButtonsToHideGroups: true,
    uxVerticalOverlayColor: '#123456',
    uxAddDaySuffixToTooltipTitle: false,
    uxDefaultTimespanEventSymbol: 'bar',
    uxDefaultTimestampEventSymbol: 'diamond',
    frontMatterProperty_gantt_this_optional: false,
    frontMatterProperty_event_time_start: 'start',
    frontMatterProperty_event_time_end: 'end',
    frontMatterProperty_event_time_of_day: 'time',
    frontMatterProperty_calendar_name: 'calendar',
    frontMatterProperty_gantt_this: 'gantt',
    frontMatterProperty_event_calendar: 'cal',
    frontMatterProperty_event_color: 'color',
    frontMatterProperty_event_name: 'name',
    frontMatterProperty_event_group: 'group',
    frontMatterProperty_event_icon_name: 'icon',
    frontMatterProperty_event_icon_color: 'icon-color',
    frontMatterProperty_event_symbol: 'symbol',
    frontMatterProperty_note_header: 'header',
    frontMatterProperty_event_predecessors: 'predecessors',
    frontMatterProperty_event_successors: 'successors',
    ...overrides
  } as PluginSettings
}

function makeRawInput(overrides: Partial<RawChartInput> = {}): RawChartInput {
  return {
    eventPath: undefined,
    eventPathSearchRecursive: undefined,
    calendarPath: undefined,
    calendarPathSearchRecursive: undefined,
    ...overrides
  } as RawChartInput
}

function makeChartContext() {
  const calendarCache = new Map<string, CalendarConfig>([
    ['gregorian', TestCalendarConfigs.baseGregorian],
    ['mayan', TestCalendarConfigs.mayan]
  ])
  return {
    calendarCache,
    addLog: vi.fn(),
    addErr: vi.fn()
  } as unknown as ChartContext
}

describe('SettingsContext', () => {
  let globalSettings: PluginSettings

  beforeEach(() => {
    vi.restoreAllMocks()
    globalSettings = makeGlobalSettings()
  })

  it('initializes local settings, copies overwritable flags, and clones group/calendar maps', () => {
    const raw = makeRawInput({eventPath: 'custom-events', calendarPath: 'custom-cals'})
    const ctx = new SettingsContext(globalSettings, raw)

    expect(ctx.eventPath).toBe('custom-events')
    expect(ctx.calendarPath).toBe('custom-cals')
    expect(ctx.eventPathSearchRecursive).toBe(true)
    expect(ctx.calendarPathSearchRecursive).toBe(false)
    expect(ctx.getGroupConfig('g1')).toEqual({id: 'g1', visible: true})
    expect(ctx.getGroupConfig('g1')).not.toBe(globalSettings.groups[0])
    expect(ctx.getCalendarConfig('mayan')).toEqual({id: 'mayan', visible: true})
  })

  it('creates and caches fallback group config via getOrCreateGroupConfig', () => {
    const ctx = new SettingsContext(globalSettings, makeRawInput())
    const created = ctx.getOrCreateGroupConfig('unknown-group')

    expect(created).toEqual({id: 'unknown-group', visible: true, unknown: true})
    expect(ctx.getOrCreateGroupConfig('unknown-group')).toBe(created)
  })

  it('refreshes group and calendar maps on updateGrpAndCalData', () => {
    const ctx = new SettingsContext(globalSettings, makeRawInput())
    globalSettings.groups.push({id: 'g3', visible: true})

    ctx.updateGrpAndCalData()
    expect(ctx.getGroupConfig('g3')).toEqual({id: 'g3', visible: true})
  })

  it('exposes paired local/global getters and setters', () => {
    const ctx = new SettingsContext(globalSettings, makeRawInput())

    ctx.showPanAndZoomButtonsInToolbar = false
    ctx.toolbarBelowChart = true
    ctx.drawVerticalLineOnHover = false
    ctx.highlightHoveredEvent = false
    ctx.stickyCalAxes = false
    ctx.stickyToolbar = false
    ctx.showMoons = false
    ctx.colorCodeCalendarAxes = true
    ctx.highlightRelatedEvents = true
    ctx.drawArrows = true
    ctx.scrollingWithMouseWheel = true

    expect(ctx.showPanAndZoomButtonsInToolbar).toBe(false)
    expect(ctx.toolbarBelowChart).toBe(true)
    expect(ctx.drawVerticalLineOnHover).toBe(false)
    expect(ctx.highlightHoveredEvent).toBe(false)
    expect(ctx.stickyCalAxes).toBe(false)
    expect(ctx.stickyToolbar).toBe(false)
    expect(ctx.showMoons).toBe(false)
    expect(ctx.colorCodeCalendarAxes).toBe(true)
    expect(ctx.highlightRelatedEvents).toBe(true)
    expect(ctx.drawArrows).toBe(true)
    expect(ctx.scrollingWithMouseWheel).toBe(true)
  })

  it('reports date bounds flags and day values', () => {
    const ctx = new SettingsContext(globalSettings, makeRawInput())
    expect(ctx.hasDateBounds).toBe(false)

    ctx.local.lowerBoundDateParsed = {days: -10} as never
    ctx.local.centerHereDateParsed = {days: 0} as never
    ctx.local.upperBoundDateParsed = {days: 25} as never

    expect(ctx.hasDateBounds).toBe(true)
    expect(ctx.lowerBoundDay).toBe(-10)
    expect(ctx.centerHereDay).toBe(0)
    expect(ctx.upperBoundDay).toBe(25)
  })

  it('parses numeric and string chart bounds using the selected calendar config', () => {
    const parseSpy = vi.spyOn(DateParser, 'fromRawFrontmatter').mockReturnValue({days: 42} as never)
    const chartCtx = makeChartContext()
    const ctx = new SettingsContext(
      globalSettings,
      makeRawInput({
        calendar: 'mayan',
        lowerBoundDate: -100,
        centerHereDate: '13.0.0.0.0',
        upperBoundDate: 500
      })
    )

    ctx.parseRawChartInput(chartCtx)

    expect(parseSpy).toHaveBeenCalledWith('13.0.0.0.0', TestCalendarConfigs.mayan)
    expect(ctx.lowerBoundDay).toBe(-100)
    expect(ctx.centerHereDay).toBe(42)
    expect(ctx.upperBoundDay).toBe(500)
  })

  it('logs missing calendar when parsing bounds', () => {
    const chartCtx = makeChartContext()
    const ctx = new SettingsContext(
      globalSettings,
      makeRawInput({calendar: 'missing-cal', centerHereDate: '2026-01-01'})
    )

    ctx.parseRawChartInput(chartCtx)
    expect(chartCtx.addLog).toHaveBeenCalledWith('noCalForChartBounds', {calendarID: 'missing-cal'})
  })

  it('records GanttError with context prefix and logs illegal bound formats', () => {
    const chartCtx = makeChartContext()
    const ctx = new SettingsContext(globalSettings, makeRawInput())
    vi.spyOn(DateParser, 'fromRawFrontmatter').mockImplementation(() => {
      throw new GanttError(
        'invalidDate' as never,
        'error' as never,
        'bad date',
        'parse' as never,
        'events/test.md'
      )
    })

    expect(ctx.parseCodeBlockDate(chartCtx, 'invalid', TestCalendarConfigs.baseGregorian, 'lower bound')).toBeUndefined()
    expect(chartCtx.addErr).toHaveBeenCalledWith(
      expect.objectContaining({message: 'Invalid lower bound. bad date'})
    )

    expect(ctx.parseCodeBlockDate(chartCtx, {} as never, TestCalendarConfigs.baseGregorian, 'upper bound')).toBeUndefined()
    expect(chartCtx.addLog).toHaveBeenCalledWith('illegalChartBoundFormat', {
      bound: 'upper bound',
      date: '[object Object]'
    })
  })
})

it('proxies global-only getters without copy-paste drift', () => {
  const global = makeGlobalSettings({
    defaultCalendar: 'cal-default',
    defaultGroup: 'grp-default',
    uxDefaultTimespanEventSymbol: 'rect' as never,
    uxDefaultTimestampEventSymbol: 'circle' as never,
    fallbackColorForIcons: '#111111',
    fallbackColor: '#222222',
    viewEventRowHeight: 31,
    viewEventShapeHeight: 19,
    viewEventIconHeight: 17,
    uxVerticalLineEventWidth: 3,
    showButtonsToHideGroups: false,
    uxVerticalOverlayColor: '#333333',
    uxAddDaySuffixToTooltipTitle: true,
    uxRerenderCooldownSeconds: 4,
    useFilenameAsFallbackStartDate: true,
    autoRestrictZoom: true,
    uxZoomButton: 'Ctrl' as never,
    uxPanButton: 'Meta' as never,
    frontMatterProperty_gantt_this_optional: true,
    frontMatterProperty_event_time_start: 'fm_start',
    frontMatterProperty_event_time_end: 'fm_end',
    frontMatterProperty_event_time_of_day: 'fm_tod',
    frontMatterProperty_calendar_name: 'fm_cal_name',
    frontMatterProperty_gantt_this: 'fm_gantt',
    frontMatterProperty_event_calendar: 'fm_cal',
    frontMatterProperty_event_color: 'fm_color',
    frontMatterProperty_event_name: 'fm_name',
    frontMatterProperty_event_group: 'fm_group',
    frontMatterProperty_event_icon_name: 'fm_icon_name',
    frontMatterProperty_event_icon_color: 'fm_icon_color',
    frontMatterProperty_event_symbol: 'fm_symbol',
    frontMatterProperty_note_header: 'fm_header',
    frontMatterProperty_event_predecessors: 'fm_pred',
    frontMatterProperty_event_successors: 'fm_succ'
  })
  const ctx = new SettingsContext(global, makeRawInput())

  expect(ctx.calendars).toBe(global.calendars)
  expect(ctx.defaultCalendar).toBe('cal-default')
  expect(ctx.defaultGroup).toBe('grp-default')
  expect(ctx.uxDefaultTimespanEventSymbol).toBe(global.uxDefaultTimespanEventSymbol)
  expect(ctx.uxDefaultTimestampEventSymbol).toBe(global.uxDefaultTimestampEventSymbol)
  expect(ctx.fallbackColorForIcons).toBe('#111111')
  expect(ctx.fallbackColor).toBe('#222222')
  expect(ctx.viewEventRowHeight).toBe(31)
  expect(ctx.viewEventShapeHeight).toBe(19)
  expect(ctx.viewEventIconHeight).toBe(17)
  expect(ctx.uxVerticalLineEventWidth).toBe(3)
  expect(ctx.showButtonsToHideGroups).toBe(false)
  expect(ctx.uxVerticalOverlayColor).toBe('#333333')
  expect(ctx.uxAddDaySuffixToTooltipTitle).toBe(true)
  expect(ctx.rerenderCooldownSeconds).toBe(4)
  expect(ctx.useFilenameAsFallbackStartDate).toBe(true)
  expect(ctx.autoRestrictZoom).toBe(true)
  expect(ctx.uxZoomButton).toBe(global.uxZoomButton)
  expect(ctx.uxPanButton).toBe(global.uxPanButton)
  expect(ctx.frontMatterProperty_gantt_this_optional).toBe(true)
  expect(ctx.frontMatterProperty_event_time_start).toBe('fm_start')
  expect(ctx.frontMatterProperty_event_time_end).toBe('fm_end')
  expect(ctx.frontMatterProperty_event_time_of_day).toBe('fm_tod')
  expect(ctx.frontMatterProperty_calendar_name).toBe('fm_cal_name')
  expect(ctx.frontMatterProperty_gantt_this).toBe('fm_gantt')
  expect(ctx.frontMatterProperty_event_calendar).toBe('fm_cal')
  expect(ctx.frontMatterProperty_event_color).toBe('fm_color')
  expect(ctx.frontMatterProperty_event_name).toBe('fm_name')
  expect(ctx.frontMatterProperty_event_group).toBe('fm_group')
  expect(ctx.frontMatterProperty_event_icon_name).toBe('fm_icon_name')
  expect(ctx.frontMatterProperty_event_icon_color).toBe('fm_icon_color')
  expect(ctx.frontMatterProperty_event_symbol).toBe('fm_symbol')
  expect(ctx.frontMatterProperty_note_header).toBe('fm_header')
  expect(ctx.frontMatterProperty_event_predecessors).toBe('fm_pred')
  expect(ctx.frontMatterProperty_event_successors).toBe('fm_succ')
})

it('isolates each paired setter so mutating one local flag does not leak to others', () => {
  const global = makeGlobalSettings({
    showPanAndZoomButtonsInToolbar: true,
    uxMoveToolbarBelowChart: false,
    mouseOverEventShowVerticalLine: true,
    mouseOverEventShowBox: true,
    uxMakeCalAxesSticky: true,
    uxMakeToolbarSticky: true,
    uxShowMoons: true,
    uxUseCalColorForCalAxis: false,
    uxHighlightRelatedEvents: false,
    uxConnectRelatedEvents: false,
    uxScrollingWithMouseWheel: false,
    uxRenderEventsAccordingToTimeOfDay: false
  })
  const ctx = new SettingsContext(global, makeRawInput())

  const pairs: Array<[keyof SettingsContext, keyof LocalChartSettings, unknown]> = [
    ['showPanAndZoomButtonsInToolbar', 'showPanAndZoomButtonsInToolbar', false],
    ['toolbarBelowChart', 'uxMoveToolbarBelowChart', true],
    ['drawVerticalLineOnHover', 'mouseOverEventShowVerticalLine', false],
    ['highlightHoveredEvent', 'mouseOverEventShowBox', false],
    ['stickyCalAxes', 'uxMakeCalAxesSticky', false],
    ['stickyToolbar', 'uxMakeToolbarSticky', false],
    ['showMoons', 'uxShowMoons', false],
    ['colorCodeCalendarAxes', 'uxUseCalColorForCalAxis', true],
    ['highlightRelatedEvents', 'uxHighlightRelatedEvents', true],
    ['drawArrows', 'uxConnectRelatedEvents', true],
    ['scrollingWithMouseWheel', 'uxScrollingWithMouseWheel', true]
  ]

  for (const [prop, localKey, nextVal] of pairs) {
    const freshCtx = new SettingsContext(makeGlobalSettings(global), makeRawInput())
    ;(freshCtx[prop] as unknown) = nextVal
    expect(freshCtx.local[localKey]).toBe(nextVal)
    expect(freshCtx[prop]).toBe(nextVal)
  }

  expect(ctx.moveEventsByTimeOfDay).toBe(false)
  ctx.local.uxRenderEventsAccordingToTimeOfDay = true
  expect(ctx.moveEventsByTimeOfDay).toBe(true)
})
